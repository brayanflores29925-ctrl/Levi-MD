/**
 * Levi-MD - base Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
// Configuración del grupo (6 comandos):
// ephemeral, disappearing, groupaddprivacy, abrirgp, fechargp, afgp

import db from "../../src/services/ginko-db.js";
import { state } from "#lib/theme";
import { esOwner } from "#lib/owner-check";
import { getChatTimeZone, nextTimeOccurrence } from "#lib/scheduler";
import { iniciarHorarios } from "./grupo.js";

const EPHEMERAL_PRESETS = Object.freeze({
  off: 0,
  "0": 0,
  "24h": 86400,
  "1d": 86400,
  "86400": 86400,
  "7d": 604800,
  "1w": 604800,
  "604800": 604800,
  "90d": 7776000,
  "7776000": 7776000,
});

const GROUP_ADD_PRIVACY = new Set(["all", "contacts", "contact_blacklist"]);

function leerProgramaciones(chat) {
  try {
    const data = Array.isArray(chat.groupSchedule)
      ? chat.groupSchedule
      : JSON.parse(chat.groupSchedule || "[]");
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export default {
  command: [
    "ephemeral",
    "disappearing",
    "groupaddprivacy",
    "abrirgp",
    "fechargp",
    "afgp",
  ],
  category: "group",
  description: "Configura mensajes temporales, privacidad para añadir a grupos y horarios de apertura/cierre.",
  usage: ".ephemeral 0|24h|7d|90d · .groupaddprivacy all|contacts|contact_blacklist · .abrirgp HH:MM · .fechargp HH:MM · .afgp 0",
  async run({ msg, sock, command, args, isAdmins, isBotAdmins, isOwner, usedPrefix }) {
    const cmd = String(command || "").toLowerCase();

    // ── groupaddprivacy (privacidad de la cuenta del bot: solo dueño) ──
    if (cmd === "groupaddprivacy") {
      if (!isOwner && !esOwner({ msg, sock })) {
        return msg.reply(state("onlyOwner"));
      }
      const val = (args[0] || "").toLowerCase();
      if (!GROUP_ADD_PRIVACY.has(val)) {
        return msg.reply(
          `🔒 *Quién puede añadir al bot a grupos*\n\n` +
          `Valores permitidos:\n` +
          `• \`all\` — todos\n` +
          `• \`contacts\` — solo contactos\n` +
          `• \`contact_blacklist\` — mis contactos excepto...\n\n` +
          `Ejemplo: *${usedPrefix}groupaddprivacy contacts*`,
        );
      }
      try {
        if (typeof sock.updateGroupsAddPrivacy !== "function") {
          return msg.reply("⚠️ Esta versión de Baileys no soporta `updateGroupsAddPrivacy`.");
        }
        await sock.updateGroupsAddPrivacy(val);
        return msg.reply(`✅ Privacidad de invitación a grupos actualizada a *${val}*.`);
      } catch (e) {
        return msg.reply(state("error", { detail: e?.message || String(e) }));
      }
    }

    // Los demás comandos son de grupo + admin + botAdmin
    if (!msg.isGroup) return msg.reply(state("onlyGroup"));
    if (!isAdmins && !isOwner) return msg.reply(state("onlyAdmin"));
    if (!isBotAdmins) return msg.reply(state("botNotAdmin"));

    // ── ephemeral / disappearing ───────────────────────────────────────
    if (cmd === "ephemeral" || cmd === "disappearing") {
      const raw = (args[0] || "").toLowerCase();
      if (!raw || !(raw in EPHEMERAL_PRESETS)) {
        const parsed = parseInt(raw, 10);
        if (![0, 86400, 604800, 7776000].includes(parsed)) {
          return msg.reply(
            `⏳ *Mensajes temporales (ephemeral)*\n\n` +
            `Duraciones admitidas por WhatsApp:\n` +
            `• \`0\` / \`off\` — desactivar\n` +
            `• \`86400\` / \`24h\` — 24 horas\n` +
            `• \`604800\` / \`7d\` — 7 días\n` +
            `• \`7776000\` / \`90d\` — 90 días\n\n` +
            `Ejemplo: *${usedPrefix}${cmd} 24h*`,
          );
        }
      }
      const seconds = raw in EPHEMERAL_PRESETS ? EPHEMERAL_PRESETS[raw] : parseInt(raw, 10);
      try {
        if (typeof sock.groupToggleEphemeral !== "function") {
          return msg.reply("⚠️ Esta versión de Baileys no soporta `groupToggleEphemeral`.");
        }
        await sock.groupToggleEphemeral(msg.chat, seconds);
        const label =
          seconds === 0 ? "desactivados ⚪"
          : seconds === 86400 ? "24 horas 🟢"
          : seconds === 604800 ? "7 días 🟢"
          : "90 días 🟢";
        return msg.reply(`⏳ Mensajes temporales configurados: *${label}* (${seconds}s).`);
      } catch (e) {
        return msg.reply(state("error", { detail: e?.message || String(e) }));
      }
    }

    // ── afgp 0 (cancelar / ver horarios de apertura y cierre) ─────────
    if (cmd === "afgp") {
      const arg0 = (args[0] || "").toLowerCase();
      const chat = db.getChat(msg.chat) || {};
      const list = leerProgramaciones(chat);
      if (["0", "off", "clear", "cancelar", "borrar"].includes(arg0)) {
        db.setChat(msg.chat, "groupSchedule", []);
        return msg.reply(`🗑️ Se cancelaron *${list.length}* horario(s) de apertura/cierre de este grupo.`);
      }
      if (!list.length) {
        return msg.reply(
          `📭 No hay horarios automáticos de apertura/cierre activos.\n` +
          `Usa *${usedPrefix}abrirgp 08:00*, *${usedPrefix}fechargp 23:00* o *${usedPrefix}afgp 0* para limpiar.`,
        );
      }
      const tz = getChatTimeZone(msg.chat);
      const lines = list
        .sort((a, b) => a.at - b.at)
        .map((e, i) => {
          const h = new Intl.DateTimeFormat("es", {
            timeZone: tz,
            day: "2-digit",
            month: "2-digit",
            hour: "2-digit",
            minute: "2-digit",
            hourCycle: "h23",
          }).format(new Date(e.at));
          return `${i + 1}. ${e.action === "abrir" ? "🔓 Abrir" : "🔒 Cerrar"} — *${h}* (${tz})`;
        });
      return msg.reply(`⏰ *Horarios del grupo*\n\n${lines.join("\n")}\n\n_Para cancelar todos: *${usedPrefix}afgp 0*_`);
    }

    // ── abrirgp HH:MM / fechargp HH:MM ────────────────────────────────
    if (cmd === "abrirgp" || cmd === "fechargp") {
      iniciarHorarios(sock);
      const hhmm = (args[0] || "").trim();
      const action = cmd === "abrirgp" ? "abrir" : "cerrar";
      if (!hhmm) {
        return msg.reply(
          `⏰ *Programar ${action} grupo*\n` +
          `Uso: *${usedPrefix}${cmd} HH:MM* (formato 24h)\n` +
          `Ejemplo: *${usedPrefix}${cmd} ${action === "abrir" ? "08:00" : "23:00"}*\n` +
          `Cancelar: *${usedPrefix}afgp 0*`,
        );
      }
      const tz = getChatTimeZone(msg.chat);
      const at = nextTimeOccurrence(hhmm, tz);
      if (!at) {
        return msg.reply(`⚠️ Hora inválida. Usa formato 24 horas \`HH:MM\` (ej. \`08:00\` o \`23:30\`).`);
      }
      const chat = db.getChat(msg.chat) || {};
      const events = leerProgramaciones(chat).filter((e) => e && e.action !== action);
      events.push({ action, at, hhmm, tz });
      db.setChat(msg.chat, "groupSchedule", events);

      const formatted = new Intl.DateTimeFormat("es", {
        timeZone: tz,
        weekday: "short",
        day: "2-digit",
        month: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
      }).format(new Date(at));
      return msg.reply(
        `${action === "abrir" ? "🔓" : "🔒"} *Programación guardada*\n` +
        `• Acción: *${action === "abrir" ? "Abrir grupo" : "Cerrar grupo"}*\n` +
        `• Cuándo: *${formatted}* (\`${tz}\`)\n` +
        `_Cancelar todo: *${usedPrefix}afgp 0*_`,
      );
    }
  },
};
