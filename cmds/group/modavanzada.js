/**
 * Levi-MD - base Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
// Moderación avanzada (8 comandos):
// antifoto, antivideo, antimidia, antigringo, antibot, antiflood, antimencion, antiporno

import db from "../../src/services/ginko-db.js";

const DEFAULT_PREFIXES = ["212", "234", "62", "91", "92", "880", "254", "84", "63"];

const SIMPLE_TOGGLES = Object.freeze({
  antifoto: { col: "antifoto", label: "Anti-foto", desc: "elimina fotos enviadas por miembros no admin" },
  antivideo: { col: "antivideo", label: "Anti-video", desc: "elimina videos enviados por miembros no admin" },
  antimidia: { col: "antimidia", label: "Anti-multimedia", desc: "elimina fotos, videos, audios, stickers y documentos" },
  antibot: { col: "antibot", label: "Anti-bot", desc: "expulsa cuentas automatizadas no autorizadas" },
  antiporno: { col: "antiporno", label: "Anti-porno", desc: "elimina enlaces y contenido adulto explícito" },
});

function parseOnOff(val = "") {
  const s = String(val).trim().toLowerCase();
  if (["on", "1", "si", "sí", "activar", "enable", "true"].includes(s)) return 1;
  if (["off", "0", "no", "desactivar", "disable", "false"].includes(s)) return 0;
  return null;
}

function parsePrefixes(raw) {
  try {
    const arr = typeof raw === "string" ? JSON.parse(raw || "[]") : raw;
    if (Array.isArray(arr) && arr.length) return arr.map((x) => String(x).replace(/\D/g, "")).filter(Boolean);
  } catch {}
  return [...DEFAULT_PREFIXES];
}

export default {
  command: [
    "antifoto",
    "antivideo",
    "antimidia",
    "antigringo",
    "antibot",
    "antiflood",
    "antimencion",
    "antiporno",
  ],
  category: "group",
  description: "Activa y configura filtros de moderación avanzada en el grupo.",
  usage: ".antifoto on/off · .antiflood on [max] [seg] · .antigringo on [prefijos] · .antimencion on [max]",
  groupOnly: true,
  isAdmin: true,
  botAdmin: true,
  async run({ msg, command, args, usedPrefix }) {
    const cmd = String(command || "").toLowerCase();
    const chat = db.getChat(msg.chat) || {};
    const arg0 = (args[0] || "").toLowerCase();

    // ── Toggles simples ──────────────────────────────────────────────
    if (SIMPLE_TOGGLES[cmd]) {
      const cfg = SIMPLE_TOGGLES[cmd];
      const next = parseOnOff(arg0);
      if (next === null) {
        const estado = chat[cfg.col] ? "🟢 *ACTIVADO*" : "⚪ *DESACTIVADO*";
        return msg.reply(
          `🛡️ *${cfg.label}*\n` +
          `Estado actual: ${estado}\n` +
          `Función: ${cfg.desc}.\n\n` +
          `Uso: *${usedPrefix}${cmd} on*  |  *${usedPrefix}${cmd} off*`,
        );
      }
      db.setChat(msg.chat, cfg.col, next);
      return msg.reply(
        `🛡️ *${cfg.label}* ${next ? "*activado* 🟢" : "*desactivado* ⚪"}.` +
        (next ? `\n_${cfg.desc.charAt(0).toUpperCase() + cfg.desc.slice(1)}. Los admins quedan exentos._` : ""),
      );
    }

    // ── Antigringo (prefijos internacionales configurables) ──────────
    if (cmd === "antigringo") {
      const lista = parsePrefixes(chat.antigringoPrefixes);
      if (arg0 === "add" || arg0 === "agregar") {
        const nuevos = args.slice(1).join(" ").split(/[\s,]+/).map((x) => x.replace(/\D/g, "")).filter((x) => x.length >= 1 && x.length <= 4);
        if (!nuevos.length) return msg.reply(`Indica uno o más prefijos numéricos.\nEjemplo: *${usedPrefix}antigringo add 212 234 91*`);
        const merged = [...new Set([...lista, ...nuevos])];
        db.setChat(msg.chat, "antigringoPrefixes", merged);
        return msg.reply(`🛡️ Prefijos restringidos actualizados:\n${merged.map((p) => `+${p}`).join(", ")}`);
      }
      if (arg0 === "del" || arg0 === "rm" || arg0 === "quitar") {
        const quitar = new Set(args.slice(1).join(" ").split(/[\s,]+/).map((x) => x.replace(/\D/g, "")).filter(Boolean));
        if (!quitar.size) return msg.reply(`Ejemplo: *${usedPrefix}antigringo del 91*`);
        const nextList = lista.filter((p) => !quitar.has(p));
        db.setChat(msg.chat, "antigringoPrefixes", nextList);
        return msg.reply(`🛡️ Prefijos restantes:\n${nextList.length ? nextList.map((p) => `+${p}`).join(", ") : "(predeterminados)"}`);
      }
      if (arg0 === "reset") {
        db.setChat(msg.chat, "antigringoPrefixes", DEFAULT_PREFIXES);
        return msg.reply(`🛡️ Prefijos restaurados: ${DEFAULT_PREFIXES.map((p) => `+${p}`).join(", ")}`);
      }
      const next = parseOnOff(arg0);
      if (next === null) {
        const estado = chat.antigringo ? "🟢 *ACTIVADO*" : "⚪ *DESACTIVADO*";
        return msg.reply(
          `🛡️ *Filtro de prefijos internacionales (antigringo)*\n` +
          `Estado: ${estado}\n` +
          `Prefijos restringidos: ${lista.map((p) => `+${p}`).join(", ")}\n\n` +
          `Uso:\n` +
          `• *${usedPrefix}antigringo on* / *off*\n` +
          `• *${usedPrefix}antigringo add 212 234*\n` +
          `• *${usedPrefix}antigringo del 212*\n` +
          `• *${usedPrefix}antigringo reset*`,
        );
      }
      // Si pasan prefijos junto a `on`, guardarlos de una vez
      const extraPrefs = args.slice(1).join(" ").split(/[\s,]+/).map((x) => x.replace(/\D/g, "")).filter((x) => x.length >= 1 && x.length <= 4);
      if (extraPrefs.length) db.setChat(msg.chat, "antigringoPrefixes", [...new Set(extraPrefs)]);
      db.setChat(msg.chat, "antigringo", next);
      const actuales = extraPrefs.length ? [...new Set(extraPrefs)] : lista;
      return msg.reply(
        `🛡️ *Filtro de prefijos (antigringo)* ${next ? "*activado* 🟢" : "*desactivado* ⚪"}.` +
        (next ? `\nPrefijos activos: ${actuales.map((p) => `+${p}`).join(", ")}` : ""),
      );
    }

    // ── Antiflood configurable ───────────────────────────────────────
    if (cmd === "antiflood") {
      const curMax = Number(chat.antifloodMax) || 5;
      const curSec = Number(chat.antifloodSec) || 8;
      const next = parseOnOff(arg0);
      if (next === null) {
        const estado = chat.antiflood ? "🟢 *ACTIVADO*" : "⚪ *DESACTIVADO*";
        return msg.reply(
          `🌊 *Anti-flood*\n` +
          `Estado: ${estado}\n` +
          `Umbral: *${curMax}* mensajes en *${curSec}* segundos\n\n` +
          `Uso: *${usedPrefix}antiflood on [max] [segundos]*  |  *${usedPrefix}antiflood off*\n` +
          `Ejemplo: *${usedPrefix}antiflood on 6 10*`,
        );
      }
      const newMax = parseInt(args[1], 10);
      const newSec = parseInt(args[2], 10);
      const maxVal = Number.isFinite(newMax) ? Math.max(2, Math.min(30, newMax)) : curMax;
      const secVal = Number.isFinite(newSec) ? Math.max(2, Math.min(120, newSec)) : curSec;
      db.setChat(msg.chat, "antiflood", next);
      if (Number.isFinite(newMax)) db.setChat(msg.chat, "antifloodMax", maxVal);
      if (Number.isFinite(newSec)) db.setChat(msg.chat, "antifloodSec", secVal);
      return msg.reply(
        `🌊 *Anti-flood* ${next ? `*activado* 🟢 (máx. ${maxVal} msgs / ${secVal}s)` : "*desactivado* ⚪"}.`,
      );
    }

    // ── Antimención masiva ───────────────────────────────────────────
    if (cmd === "antimencion") {
      const curMax = Number(chat.antimencionMax) || 5;
      const next = parseOnOff(arg0);
      if (next === null) {
        const estado = chat.antimencion ? "🟢 *ACTIVADO*" : "⚪ *DESACTIVADO*";
        return msg.reply(
          `📣 *Anti-mención masiva*\n` +
          `Estado: ${estado}\n` +
          `Máximo permitido para miembros: *${curMax}* menciones por mensaje\n\n` +
          `Uso: *${usedPrefix}antimencion on [máximo]*  |  *${usedPrefix}antimencion off*`,
        );
      }
      const newMax = parseInt(args[1], 10);
      const maxVal = Number.isFinite(newMax) ? Math.max(2, Math.min(50, newMax)) : curMax;
      db.setChat(msg.chat, "antimencion", next);
      if (Number.isFinite(newMax)) db.setChat(msg.chat, "antimencionMax", maxVal);
      return msg.reply(
        `📣 *Anti-mención masiva* ${next ? `*activado* 🟢 (bloquea ≥${maxVal} menciones y menciones de estado)` : "*desactivado* ⚪"}.`,
      );
    }
  },
};
