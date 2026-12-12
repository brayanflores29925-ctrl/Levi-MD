/** Levi-MD • SPDX-License-Identifier: AGPL-3.0-only */
import db from '../src/services/ginko-db.js';
import { mismaPersona } from '#lib/lid';
import { botJid } from '#serialize';
import { esOwner, soloDigitos, esLid } from '#lib/owner-check';

const activity = new Map();
const floodActivity = new Map();
const warnCooldown = new Map();
const ultimoLento = new Map();

const insultos = /\b(?:puta|puto|mierda|imbecil|idiota|pendejo|pendeja|malparido|hijoputa|cabron)\b/i;
const ADULT_CONTENT_RE = /(?:https?:\/\/)?(?:www\.)?(?:pornhub|xvideos|xnxx|xhamster|redtube|youporn|brazzers|onlyfans|chaturbate|stripchat|rule34|nhentai|hanime|hentaihaven|spankbang|eporner|tube8)\.[a-z]{2,}|(?:\b(?:porno|pornografia|pornografía|pack\s+hot|packs\s+xxx|xxx\s+video|cp\s+link|hentai\s+sin\s+censura)\b)/i;
const DEFAULT_FOREIGN_PREFIXES = ['212', '234', '62', '91', '92', '880', '254', '84', '63'];

function pruneMap(map, maxSize, maxAgeMs) {
  if (map.size <= maxSize) return;
  const now = Date.now();
  for (const [k, v] of map) {
    const last = Array.isArray(v) ? (v[v.length - 1] || 0) : Number(v || 0);
    if (now - last > maxAgeMs) map.delete(k);
  }
  while (map.size > maxSize) map.delete(map.keys().next().value);
}

function canWarn(chatId, userId, reason, cooldownMs = 20_000) {
  const k = `${chatId}:${userId}:${reason}`;
  const now = Date.now();
  const prev = warnCooldown.get(k) || 0;
  if (now - prev < cooldownMs) return false;
  warnCooldown.set(k, now);
  pruneMap(warnCooldown, 800, 60_000);
  return true;
}

function esIdDeBotExterno(msgId = '') {
  const id = String(msgId || '');
  if (!id) return false;
  // Patrones conocidos de clientes Baileys/automatizados no oficiales
  return /^(?:3EB0|BAE5|WA-BOT|BOT-)[A-F0-9]{8,}$/i.test(id);
}

function parsePrefixes(raw) {
  try {
    const arr = typeof raw === 'string' ? JSON.parse(raw || '[]') : raw;
    if (Array.isArray(arr) && arr.length) return arr.map(x => String(x).replace(/\D/g, '')).filter(Boolean);
  } catch {}
  return DEFAULT_FOREIGN_PREFIXES;
}

export async function before({ msg, sock, groupMetadata, isAdmins, isBotAdmins, isOwner }) {
  if (!msg.isGroup || msg.fromMe || !msg.sender || !msg.key?.id) return;
  const chat = db.getChat(msg.chat) || {};
  const bot = botJid(sock);
  if (chat.primaryBot && !mismaPersona(chat.primaryBot, bot)) return;

  // Rápido: si no hay ninguna regla activa ni usuarios muteados, salir sin trabajo extra
  let muted;
  try { muted = JSON.parse(chat.mutedUsers || '[]'); } catch { muted = []; }
  const isMuted = Array.isArray(muted) && muted.some(id => mismaPersona(id, msg.sender));
  const lento = Math.max(0, Number(chat.slowmode) || 0);

  const anyRule =
    isMuted ||
    lento > 0 ||
    chat.antispam ||
    chat.antipalabrotas ||
    chat.antifoto ||
    chat.antivideo ||
    chat.antimidia ||
    chat.antigringo ||
    chat.antibot ||
    chat.antiflood ||
    chat.antimencion ||
    chat.antiporno;
  if (!anyRule) return;

  const inner = msg.message || {};
  const hasImage = !!inner.imageMessage;
  const hasVideo = !!(inner.videoMessage || inner.ptvMessage);
  const hasAudio = !!inner.audioMessage;
  const hasDoc = !!inner.documentMessage;
  const hasSticker = !!inner.stickerMessage;
  const hasAnyMedia = hasImage || hasVideo || hasAudio || hasDoc || hasSticker;
  const text = msg.text || '';

  let shouldDelete = false;
  let shouldKick = false;
  let reason = '';

  if (isMuted) {
    shouldDelete = true;
    reason = 'mute';
  }

  // Modo lento: mínimo de segundos entre mensajes por usuario.
  if (!shouldDelete && lento > 0 && !msg.isBot) {
    const claveLenta = `${msg.chat}:${msg.sender}`;
    const ahora = Date.now();
    const anterior = Number(ultimoLento.get(claveLenta) || 0);
    if (anterior && ahora - anterior < lento * 1000) {
      shouldDelete = true;
      reason = 'slowmode';
    } else {
      ultimoLento.set(claveLenta, ahora);
    }
  }

  // 1. Antibot (antes de ignorar msg.isBot)
  if (!shouldDelete && chat.antibot && (msg.isBot || esIdDeBotExterno(msg.key.id))) {
    shouldDelete = true;
    shouldKick = true;
    reason = 'antibot';
  }

  // Ignorar otros checks para mensajes propios de bots si antibot está off
  if (msg.isBot && !shouldDelete) return;

  // 2. Antigringo (prefijos internacionales configurados)
  if (!shouldDelete && chat.antigringo && !esLid(msg.sender)) {
    const digits = soloDigitos(msg.senderPn || msg.sender);
    if (digits) {
      const blocked = parsePrefixes(chat.antigringoPrefixes);
      if (blocked.some(pref => digits.startsWith(pref))) {
        shouldDelete = true;
        shouldKick = true;
        reason = 'antigringo';
      }
    }
  }

  // 3. Antimidia / Antifoto / Antivideo
  if (!shouldDelete && chat.antimidia && hasAnyMedia) {
    shouldDelete = true;
    reason = 'antimidia';
  } else if (!shouldDelete && chat.antifoto && hasImage) {
    shouldDelete = true;
    reason = 'antifoto';
  } else if (!shouldDelete && chat.antivideo && hasVideo) {
    shouldDelete = true;
    reason = 'antivideo';
  }

  // 4. Antiporno (enlaces o términos adultos explícitos)
  if (!shouldDelete && chat.antiporno && text && ADULT_CONTENT_RE.test(text)) {
    shouldDelete = true;
    reason = 'antiporno';
  }

  // 5. Antimención masiva
  if (!shouldDelete && chat.antimencion) {
    const maxMentions = Math.max(2, Number(chat.antimencionMax) || 5);
    const mentionCount = Array.isArray(msg.mentionedJid) ? msg.mentionedJid.length : 0;
    const isStatusMention = !!inner.groupStatusMentionMessage;
    const tagAllText = /@(?:todos|everyone|all|here)\b/i.test(text) && mentionCount >= 3;
    if (isStatusMention || mentionCount >= maxMentions || tagAllText) {
      shouldDelete = true;
      reason = 'antimencion';
    }
  }

  // 6. Antiflood configurable (ráfagas)
  if (!shouldDelete && chat.antiflood) {
    const maxMsgs = Math.max(2, Math.min(30, Number(chat.antifloodMax) || 5));
    const winMs = Math.max(2, Math.min(120, Number(chat.antifloodSec) || 8)) * 1000;
    const now = Date.now();
    const k = `${msg.chat}:${msg.sender}`;
    const prev = (floodActivity.get(k) || []).filter(t => now - t < winMs);
    prev.push(now);
    floodActivity.set(k, prev);
    pruneMap(floodActivity, 1500, 120_000);
    if (prev.length > maxMsgs) {
      shouldDelete = true;
      reason = 'antiflood';
    }
  }

  // 7. Antispam clásico + antipalabrotas
  if (!shouldDelete && chat.antispam && text) {
    const now = Date.now();
    const k = `${msg.chat}:${msg.sender}`;
    const prev = (activity.get(k) || []).filter(t => now - t < 10000);
    prev.push(now);
    activity.set(k, prev);
    pruneMap(activity, 1500, 20_000);
    if (text.length > 4000 || prev.length > 6) {
      shouldDelete = true;
      reason = 'antispam';
    }
  }
  if (!shouldDelete && chat.antipalabrotas && insultos.test(text)) {
    shouldDelete = true;
    reason = 'antipalabrotas';
  }

  if (!shouldDelete) return;

  // Nunca moderar admins, dueño del bot ni cuando el bot no es admin
  if (isOwner || esOwner({ msg, sock })) return;

  let senderIsAdmin = typeof isAdmins === 'boolean' ? isAdmins : false;
  let botIsAdmin = typeof isBotAdmins === 'boolean' ? isBotAdmins : false;
  if (!groupMetadata?.participants) {
    const meta = await sock.groupMetadata(msg.chat).catch(() => null);
    if (!meta?.participants) return;
    const find = id => meta.participants.find(p => [p.id, p.lid, p.phoneNumber].some(x => x && mismaPersona(x, id)));
    senderIsAdmin = !!find(msg.sender)?.admin;
    botIsAdmin = !!find(bot)?.admin;
  }
  if (senderIsAdmin || !botIsAdmin) return;

  await sock.sendMessage(msg.chat, {
    delete: {
      remoteJid: msg.chat,
      fromMe: false,
      id: msg.key.id,
      participant: msg.key.participant || msg.sender,
    },
  }).catch(() => {});

  const userNum = soloDigitos(msg.sender) || msg.sender.split('@')[0];
  const avisos = {
    antifoto: `🖼️ @${userNum}, las fotos están desactivadas en este grupo.`,
    antivideo: `🎬 @${userNum}, los videos están desactivados en este grupo.`,
    antimidia: `📵 @${userNum}, los archivos multimedia están desactivados en este grupo.`,
    antiporno: `🔞 @${userNum}, el contenido adulto está prohibido en este grupo.`,
    antimencion: `📣 @${userNum}, las menciones masivas solo están permitidas para admins.`,
    antiflood: `🌊 @${userNum}, baja el ritmo (antiflood activo).`,
    antibot: `🤖 @${userNum} fue detectado como cuenta automatizada y retirado.`,
    antigringo: `🛡️ @${userNum} fue retirado porque su prefijo internacional está restringido en este grupo.`,
    slowmode: `🐢 @${userNum}, el modo lento está activo en este grupo.`,
  };

  if (avisos[reason] && canWarn(msg.chat, msg.sender, reason)) {
    await sock.sendMessage(msg.chat, { text: avisos[reason], mentions: [msg.sender] }).catch(() => {});
  }

  if (shouldKick) {
    await sock.groupParticipantsUpdate(msg.chat, [msg.sender], 'remove').catch(() => {});
  }
}
