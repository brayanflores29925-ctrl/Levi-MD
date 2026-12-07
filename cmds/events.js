/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
import log from "#logger";
import { botJid, deleteCachedMeta, getCachedMeta, normalizeJid, resolveJidSync, resolveParticipantJid, setCachedMeta } from "#serialize";
import chalk from 'chalk';
import moment from 'moment-timezone';
import db from '../src/services/ginko-db.js';
import { liteLimits } from '../src/lib/lite-mode.js';
import { esOwner, soloDigitos, esLid } from '#lib/owner-check';
import { getBotTimeZone } from '#lib/scheduler';
import * as lid from '#lib/lid';

const DEFAULT_FOREIGN_PREFIXES = ['212', '234', '62', '91', '92', '880', '254', '84', '63'];

function getGroupAdmins(participants) {
  return (participants ?? []).filter(p => p.admin === 'admin' || p.admin === 'superadmin').map(p => p.id).filter(Boolean);
}

function resolveEventParticipant(p, sock) {
  if (typeof p === 'string') return resolveJidSync(p, sock) || p;
  return resolveParticipantJid(p, sock) || normalizeJid(p.id || p.phoneNumber || p.jid || p.lid || '') || '';
}

function parsePrefixes(raw) {
  try {
    const arr = typeof raw === 'string' ? JSON.parse(raw || '[]') : raw;
    if (Array.isArray(arr) && arr.length) return arr.map(x => String(x).replace(/\D/g, '')).filter(Boolean);
  } catch {}
  return DEFAULT_FOREIGN_PREFIXES;
}

export default async (sock) => {
  if (!sock || sock._leviEventsAttached) return;
  sock._leviEventsAttached = true;

  sock.ev.on('group-participants.update', async (anu) => {
    try {
      if (['add', 'remove', 'leave', 'promote', 'demote'].includes(anu.action)) {
        deleteCachedMeta(anu.id);
      }
      const chat = db.getChat(anu.id) || {};
      const botId = botJid(sock);
      const settings = db.getSettings(botId) || {};
      const primaryBotId = chat?.primaryBot;
      const isSelf = (settings.self === 1 || settings.self === '1' || settings.self === true) || (chat.isMute === 1 || chat.isMute === true);
      if (isSelf) return;

      const needsWelcome = anu.action === 'add' && !!chat?.welcome;
      const needsGoodbye = (anu.action === 'remove' || anu.action === 'leave') && !!chat?.goodbye;
      const needsAlerts = (anu.action === 'promote' || anu.action === 'demote') && !!chat?.alerts;
      const needsGuard = anu.action === 'add' && (!!chat?.antigringo || !!chat?.antibot);

      // Si solo se fue alguien, limpiar AFK sin disparar peticiones innecesarias
      if (!needsWelcome && !needsGoodbye && !needsAlerts && !needsGuard) {
        if (anu.action === 'remove' || anu.action === 'leave') {
          for (const p of anu.participants || []) {
            const jid = resolveEventParticipant(p, sock);
            if (!jid) continue;
            const user = db.getChatUser(anu.id, jid);
            if (user && typeof user.afk === 'number' && user.afk > -1) {
              db.setChatUser(anu.id, jid, 'afk', -1);
              db.setChatUser(anu.id, jid, 'afkReason', '');
            }
          }
        }
        return;
      }

      const metadata = await (async () => {
        const cached = getCachedMeta(anu.id);
        if (cached) return cached;
        for (let i = 0; i < 3; i++) {
          const m = await sock.groupMetadata(anu.id).catch(() => null);
          if (m) { setCachedMeta(anu.id, m); return m; }
          await new Promise(r => setTimeout(r, 1500));
        }
        return null;
      })();
      if (metadata?.participants) lid.aprenderDeGrupo(metadata);

      const groupAdmins = metadata ? getGroupAdmins(metadata.participants) : [];
      const botIsAdmin = !!metadata?.participants?.find(
        x => [x.id, x.lid, x.phoneNumber].some(id => id && lid.mismaPersona(id, botId)) && (x.admin === 'admin' || x.admin === 'superadmin')
      );
      const tz = chat.timezone || settings.timezone || getBotTimeZone() || 'America/Mexico_City';
      const nowMoment = moment.tz(tz);
      const tiempo = nowMoment.format('DD MMM YYYY');
      const tiempo2 = nowMoment.format('hh:mm A');
      const memberCount = metadata?.participants?.length || 0;
      const isPrimary = !primaryBotId || lid.mismaPersona(primaryBotId, botId);
      const limits = liteLimits();

      for (const p of anu.participants || []) {
        const jid = resolveEventParticipant(p, sock);
        if (!jid) continue;
        const phone = soloDigitos(jid) || jid.split('@')[0];

        // ── Antigringo al ingresar (prefijos internacionales bloqueados) ──
        if (anu.action === 'add' && chat?.antigringo && isPrimary && botIsAdmin) {
          const isProtected = lid.mismaPersona(jid, botId) || esOwner({ senderId: jid, sock, config: settings });
          const digits = soloDigitos(jid);
          if (!isProtected && digits && !esLid(jid)) {
            const blocked = parsePrefixes(chat.antigringoPrefixes);
            const matched = blocked.find(pref => digits.startsWith(pref));
            if (matched) {
              try {
                await sock.sendMessage(anu.id, {
                  text: `🛡️ @${phone} fue retirado automáticamente: el prefijo internacional *+${matched}* está restringido en este grupo.`,
                  mentions: [jid],
                });
                await sock.groupParticipantsUpdate(anu.id, [jid], 'remove');
                continue;
              } catch {}
            }
          }
        }

        // Solo pedimos la foto de perfil si realmente la vamos a usar
        let pp = null;
        if ((needsWelcome || needsGoodbye) && isPrimary) {
          try {
            pp = await sock.profilePictureUrl(jid, 'image');
          } catch {
            pp = null;
          }
        }

        if (needsWelcome && isPrimary) {
          if (!metadata) continue;
          let caption;
          if (chat.sWelcome && chat.sWelcome.trim() !== '') {
            caption = chat.sWelcome.replace(/@user/g, `@${phone}`).replace(/@group/g, metadata.subject).replace(/@desc/g, metadata.desc || 'Sin descripción').replace(/@members/g, memberCount).replace(/@time/g, `${tiempo} ${tiempo2}`);
          } else {
            caption = `╭┈┈⫹⫺ *¡BIENVENIDO(A)!* ⫹⫺┈┈╮\n│ ◈ *Usuario* : @${phone}\n│ ◈ *Grupo*   : *${metadata.subject}*\n│ ◈ *Miembros*: *#${memberCount}*\n│ ◈ *Hora*    : \`${tiempo2}\`\n╰┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈╯\n\n_Usa .menu para ver la lista de comandos disponibles._`;
          }

          let cardBuffer = null;
          if (!limits.skipWelcomeCard) {
            try {
              const { generateWelcomeCard } = await import('../src/lib/cardGenerator.js');
              cardBuffer = await generateWelcomeCard({
                groupName: metadata.subject,
                memberName: phone,
                memberCount,
                avatarUrl: pp,
              });
            } catch {}
          }

          if (cardBuffer) {
            await sock.sendMessage(anu.id, { image: cardBuffer, caption, mentions: [jid] });
          } else if (pp) {
            await sock.sendMessage(anu.id, { image: { url: pp }, caption, mentions: [jid] });
          } else {
            await sock.sendMessage(anu.id, { text: caption, mentions: [jid] });
          }
        }

        if (needsGoodbye && isPrimary) {
          if (!metadata) continue;
          let caption;
          if (chat.sGoodbye && chat.sGoodbye.trim() !== '') {
            caption = chat.sGoodbye.replace(/@user/g, `@${phone}`).replace(/@group/g, metadata.subject).replace(/@desc/g, metadata.desc || 'Sin descripción').replace(/@members/g, memberCount).replace(/@time/g, `${tiempo} ${tiempo2}`);
          } else {
            caption = `╭┈┈⫹⫺ *HASTA PRONTO* ⫹⫺┈┈╮\n│ ◈ *Usuario* : @${phone}\n│ ◈ *Grupo*   : *${metadata.subject}*\n│ ◈ *Restan*  : *${memberCount} miembros*\n╰┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈╯\n\n_Esperamos verte de vuelta pronto._`;
          }
          if (pp) {
            await sock.sendMessage(anu.id, { image: { url: pp }, caption, mentions: [jid] });
          } else {
            await sock.sendMessage(anu.id, { text: caption, mentions: [jid] });
          }
        }

        if (anu.action === 'remove' || anu.action === 'leave') {
          const user = db.getChatUser(anu.id, jid);
          if (user && typeof user.afk === 'number' && user.afk > -1) {
            db.setChatUser(anu.id, jid, 'afk', -1);
            db.setChatUser(anu.id, jid, 'afkReason', '');
          }
        }
        if (anu.action === 'promote' && chat?.alerts && isPrimary) {
          const authorJid = normalizeJid(anu.author) || anu.author || '';
          await sock.sendMessage(anu.id, { text: `「🛡️」 *@${phone}* ha sido promovido a *Administrador* por *@${authorJid.split('@')[0]}.*`, mentions: [jid, ...(authorJid ? [authorJid] : []), ...groupAdmins] });
        }
        if (anu.action === 'demote' && chat?.alerts && isPrimary) {
          const authorJid = normalizeJid(anu.author) || anu.author || '';
          await sock.sendMessage(anu.id, { text: `「⚠️」 *@${phone}* ha sido degradado de *Administrador* por *@${authorJid.split('@')[0]}.*`, mentions: [jid, ...(authorJid ? [authorJid] : []), ...groupAdmins] });
        }
      }
    } catch (err) {
      log.info(chalk.gray(`[ EVENT ERROR ]  → ${err}`));
    }
  });
};
