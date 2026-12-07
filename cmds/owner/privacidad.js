/**
 * Levi-MD - base Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
// Privacidad y bloqueos (9 comandos — solo dueño):
// block, unblock, privacy, blocklist,
// lastseenprivacy, onlineprivacy, pfpprivacy, statusprivacy, readreceiptprivacy

import { esOwner, soloDigitos } from "#lib/owner-check";
import { addLocalBlock, removeLocalBlock, getLocalBlocklist } from "#lib/scheduler";
import { state } from "#lib/theme";

const STANDARD_PRIV = new Set(["all", "contacts", "contact_blacklist", "none"]);
const ONLINE_PRIV = new Set(["all", "match_last_seen"]);
const RECEIPT_PRIV = new Set(["all", "none"]);

function resolverObjetivo(msg, args) {
  const fromMention = msg.mentionedJid?.[0];
  if (fromMention) return fromMention;
  if (msg.quoted?.sender) return msg.quoted.sender;
  const digits = soloDigitos(args.join(" "));
  if (digits.length >= 8 && digits.length <= 15) return `${digits}@s.whatsapp.net`;
  return "";
}

export default {
  command: [
    "block",
    "unblock",
    "privacy",
    "blocklist",
    "lastseenprivacy",
    "onlineprivacy",
    "pfpprivacy",
    "statusprivacy",
    "readreceiptprivacy",
  ],
  category: "owner",
  description: "Gestiona bloqueos y ajustes de privacidad de la cuenta del bot.",
  usage: ".block <num> · .unblock <num> · .blocklist · .privacy · .lastseenprivacy all|contacts|contact_blacklist|none",
  ownerOnly: true,
  async run({ msg, sock, command, args, usedPrefix }) {
    if (!esOwner({ msg, sock })) return msg.reply(state("onlyOwner"));
    const cmd = String(command || "").toLowerCase();

    try {
      // ── block / unblock ────────────────────────────────────────────
      if (cmd === "block" || cmd === "unblock") {
        const target = resolverObjetivo(msg, args);
        if (!target) {
          return msg.reply(`Uso: *${usedPrefix}${cmd} <número|@mención|responder>*`);
        }
        if (cmd === "block" && esOwner({ senderId: target, sock })) {
          return msg.reply("🚫 No puedes bloquear al dueño ni a la propia cuenta del bot.");
        }
        const num = soloDigitos(target) || target.split("@")[0];
        let waNote = "";
        if (typeof sock.updateBlockStatus === "function") {
          try {
            await sock.updateBlockStatus(target, cmd);
            waNote = " (WhatsApp + filtro interno)";
          } catch {
            waNote = " (filtro interno del bot; WhatsApp no confirmó bloqueo)";
          }
        }
        if (cmd === "block") addLocalBlock(target);
        else removeLocalBlock(target);
        return msg.reply(
          cmd === "block"
            ? `🚫 Usuario *+${num}* bloqueado${waNote}.`
            : `✅ Usuario *+${num}* desbloqueado${waNote}.`,
        );
      }

      // ── blocklist ──────────────────────────────────────────────────
      if (cmd === "blocklist") {
        let waList = [];
        if (typeof sock.fetchBlocklist === "function") {
          try { waList = (await sock.fetchBlocklist()) || []; } catch {}
        }
        const local = getLocalBlocklist();
        const merged = new Set([
          ...waList.map((j) => soloDigitos(j) || j),
          ...local.map((j) => soloDigitos(j) || j),
        ].filter(Boolean));
        if (!merged.size) return msg.reply("✅ No hay usuarios bloqueados.");
        const arr = [...merged];
        const preview = arr.slice(0, 40).map((n, i) => `${i + 1}. +${n}`).join("\n");
        const extra = arr.length > 40 ? `\n…y ${arr.length - 40} más.` : "";
        return msg.reply(`🚫 *Lista de bloqueados (${arr.length})*\n\n${preview}${extra}`);
      }

      // ── privacy (resumen actual) ───────────────────────────────────
      if (cmd === "privacy") {
        if (typeof sock.fetchPrivacySettings !== "function") {
          return msg.reply("⚠️ Esta versión de Baileys no soporta `fetchPrivacySettings`.");
        }
        const p = (await sock.fetchPrivacySettings(true)) || {};
        return msg.reply(
          `🔒 *Privacidad actual del bot*\n\n` +
          `• *Última vez:* \`${p.last || p.lastseen || "?"}\`\n` +
          `• *En línea:* \`${p.online || "?"}\`\n` +
          `• *Foto de perfil:* \`${p.profile || "?"}\`\n` +
          `• *Info / estado:* \`${p.status || "?"}\`\n` +
          `• *Confirmación lectura:* \`${p.readreceipts || "?"}\`\n` +
          `• *Añadir a grupos:* \`${p.groupadd || "?"}\`\n` +
          `• *Llamadas:* \`${p.calladd || "?"}\`\n\n` +
          `_Cambiar: ${usedPrefix}lastseenprivacy, ${usedPrefix}onlineprivacy, ${usedPrefix}pfpprivacy, ${usedPrefix}statusprivacy, ${usedPrefix}readreceiptprivacy, ${usedPrefix}groupaddprivacy_`,
        );
      }

      // ── lastseenprivacy ────────────────────────────────────────────
      if (cmd === "lastseenprivacy") {
        const val = (args[0] || "").toLowerCase();
        if (!STANDARD_PRIV.has(val)) {
          return msg.reply(`Uso: *${usedPrefix}lastseenprivacy all | contacts | contact_blacklist | none*`);
        }
        await sock.updateLastSeenPrivacy(val);
        return msg.reply(`✅ Privacidad de *última vez* actualizada a \`${val}\`.`);
      }

      // ── onlineprivacy ──────────────────────────────────────────────
      if (cmd === "onlineprivacy") {
        const val = (args[0] || "").toLowerCase();
        if (!ONLINE_PRIV.has(val)) {
          return msg.reply(`Uso: *${usedPrefix}onlineprivacy all | match_last_seen*`);
        }
        await sock.updateOnlinePrivacy(val);
        return msg.reply(`✅ Privacidad *en línea* actualizada a \`${val}\`.`);
      }

      // ── pfpprivacy ─────────────────────────────────────────────────
      if (cmd === "pfpprivacy") {
        const val = (args[0] || "").toLowerCase();
        if (!STANDARD_PRIV.has(val)) {
          return msg.reply(`Uso: *${usedPrefix}pfpprivacy all | contacts | contact_blacklist | none*`);
        }
        await sock.updateProfilePicturePrivacy(val);
        return msg.reply(`✅ Privacidad de *foto de perfil* actualizada a \`${val}\`.`);
      }

      // ── statusprivacy ──────────────────────────────────────────────
      if (cmd === "statusprivacy") {
        const val = (args[0] || "").toLowerCase();
        if (!STANDARD_PRIV.has(val)) {
          return msg.reply(`Uso: *${usedPrefix}statusprivacy all | contacts | contact_blacklist | none*`);
        }
        await sock.updateStatusPrivacy(val);
        return msg.reply(`✅ Privacidad de *estado/info* actualizada a \`${val}\`.`);
      }

      // ── readreceiptprivacy ─────────────────────────────────────────
      if (cmd === "readreceiptprivacy") {
        const val = (args[0] || "").toLowerCase();
        if (!RECEIPT_PRIV.has(val)) {
          return msg.reply(`Uso: *${usedPrefix}readreceiptprivacy all | none*`);
        }
        await sock.updateReadReceiptsPrivacy(val);
        return msg.reply(`✅ *Confirmaciones de lectura* actualizadas a \`${val}\`.`);
      }
    } catch (e) {
      return msg.reply(state("error", { detail: e?.message || String(e) }));
    }
  },
};
