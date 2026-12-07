/**
 * Levi-MD - base Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
// Programación y utilidades (4 comandos):
// schedule, remind, horarios, addhorapg

import db from "../../src/services/ginko-db.js";
import {
  addSchedule,
  getSchedules,
  removeSchedule,
  addReminder,
  getReminders,
  getHoraPg,
  setHoraPgForChat,
  clearHoraPgForChat,
  getAds,
  getGiveaways,
  parseDurationMs,
  formatDuration,
  formatInTimeZone,
  getChatTimeZone,
  nextTimeOccurrence,
  shortId,
  iniciarProgramador,
} from "#lib/scheduler";
import { state } from "#lib/theme";

function parseQuotedSchedule(raw) {
  const qMatch = raw.match(/^["“”'`](.+?)["“”'`]\s+(\d{1,2}:\d{2})$/);
  if (qMatch) return { message: qMatch[1].trim(), hhmm: qMatch[2].trim() };
  if (raw.includes("|")) {
    const [m, h] = raw.split("|").map((s) => s.trim());
    if (m && /^\d{1,2}:\d{2}$/.test(h || "")) return { message: m, hhmm: h };
  }
  const parts = raw.trim().split(/\s+/);
  const last = parts[parts.length - 1] || "";
  if (parts.length >= 2 && /^\d{1,2}:\d{2}$/.test(last)) {
    return { message: parts.slice(0, -1).join(" "), hhmm: last };
  }
  return null;
}

function leerGroupSchedule(chatId) {
  try {
    const chat = db.getChat(chatId) || {};
    const arr = Array.isArray(chat.groupSchedule)
      ? chat.groupSchedule
      : JSON.parse(chat.groupSchedule || "[]");
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

export default {
  command: ["schedule", "remind", "horarios", "addhorapg"],
  category: "utils",
  description: "Programa mensajes, recordatorios, alertas periódicas y consulta todos los horarios activos.",
  usage: '.schedule "mensaje" HH:MM · .remind 30m mensaje · .horarios · .addhorapg 30m [mensaje]',
  async run({ msg, sock, command, args, isAdmins, isOwner, usedPrefix }) {
    iniciarProgramador(sock);
    const cmd = String(command || "").toLowerCase();
    const raw = args.join(" ").trim();
    const tz = getChatTimeZone(msg.chat);

    // ── schedule "mensaje" HH:MM ─────────────────────────────────────
    if (cmd === "schedule") {
      if (msg.isGroup && !isAdmins && !isOwner) return msg.reply(state("onlyAdmin"));
      if ((args[0] || "").toLowerCase() === "del" || (args[0] || "").toLowerCase() === "rm") {
        const ok = removeSchedule(args[1] || "", msg.chat);
        return msg.reply(ok ? `🗑️ Mensaje programado \`${args[1]}\` eliminado.` : "❌ ID no encontrado.");
      }
      const parsed = parseQuotedSchedule(raw);
      if (!parsed) {
        return msg.reply(
          `🗓️ *Programar mensaje*\n` +
          `Uso: *${usedPrefix}schedule "mensaje" HH:MM* (o \`mensaje | HH:MM\`)\n` +
          `Ejemplo: *${usedPrefix}schedule "Buenos días equipo" 08:30*\n` +
          `Borrar: *${usedPrefix}schedule del <ID>*`,
        );
      }
      const sendAt = nextTimeOccurrence(parsed.hhmm, tz);
      if (!sendAt) {
        return msg.reply("⚠️ Hora inválida. Usa formato 24 horas `HH:MM` (ej. `09:00` o `21:45`).");
      }
      const item = addSchedule({
        chatId: msg.chat,
        message: parsed.message.slice(0, 1500),
        sendAt,
        timeZone: tz,
        createdBy: msg.sender,
      });
      return msg.reply(
        `🗓️ *Mensaje programado*\n` +
        `• ID: \`${item.id}\`\n` +
        `• Cuándo: *${formatInTimeZone(sendAt, tz)}* (\`${tz}\`)\n` +
        `• Texto: ${item.message}`,
      );
    }

    // ── remind <tiempo> <mensaje> ────────────────────────────────────
    if (cmd === "remind") {
      const durRaw = (args[0] || "").trim();
      const texto = args.slice(1).join(" ").trim();
      const durMs = parseDurationMs(durRaw);
      if (!durMs || !texto) {
        return msg.reply(
          `⏰ *Crear recordatorio*\n` +
          `Uso: *${usedPrefix}remind <tiempo> <mensaje>*\n` +
          `Ejemplos:\n` +
          `• *${usedPrefix}remind 15m Revisar el servidor*\n` +
          `• *${usedPrefix}remind 2h Reunión de admins*`,
        );
      }
      if (durMs < 10_000 || durMs > 30 * 86_400_000) {
        return msg.reply("⚠️ El tiempo debe estar entre `10s` y `30d`.");
      }
      const delayLabel = formatDuration(durMs);
      const item = addReminder({
        chatId: msg.chat,
        userJid: msg.sender,
        message: texto.slice(0, 1000),
        sendAt: Date.now() + durMs,
        delayLabel,
      });
      return msg.reply(
        `⏰ *Recordatorio guardado* (\`${item.id}\`)\n` +
        `Te avisaré en *${delayLabel}*:\n_${item.message}_`,
      );
    }

    // ── addhorapg 30m [etiqueta] ─────────────────────────────────────
    if (cmd === "addhorapg") {
      if (msg.isGroup && !isAdmins && !isOwner) return msg.reply(state("onlyAdmin"));
      const sub = (args[0] || "").toLowerCase();
      if (["off", "0", "clear", "borrar"].includes(sub)) {
        const count = clearHoraPgForChat(msg.chat);
        return msg.reply(count ? `🗑️ Se eliminaron *${count}* horario(s) \`horapg\`.` : "📭 No hay horarios `horapg` activos.");
      }
      if (sub === "del" || sub === "rm") {
        const id = String(args[1] || "").trim().toLowerCase();
        const current = getHoraPg(msg.chat);
        const next = current.filter((h) => String(h.id || "").toLowerCase() !== id);
        if (next.length === current.length) return msg.reply("❌ ID no encontrado.");
        setHoraPgForChat(msg.chat, next);
        return msg.reply(`🗑️ Horario \`${id}\` eliminado.`);
      }
      const intervalMs = parseDurationMs(args[0] || "");
      if (!intervalMs || intervalMs < 60_000 || intervalMs > 30 * 86_400_000) {
        return msg.reply(
          `⏱️ *Añadir aviso horario recurrente (PG)*\n` +
          `Uso: *${usedPrefix}addhorapg <intervalo> [mensaje]*\n` +
          `Ejemplos:\n` +
          `• *${usedPrefix}addhorapg 30m*\n` +
          `• *${usedPrefix}addhorapg 1h Recuerda participar en el grupo*\n` +
          `Desactivar: *${usedPrefix}addhorapg off*`,
        );
      }
      const label = args.slice(1).join(" ").trim().slice(0, 300) || "Horario programado";
      const current = getHoraPg(msg.chat);
      const entry = {
        id: shortId(),
        chatId: msg.chat,
        at: Date.now() + intervalMs,
        intervalMs,
        label,
        timeZone: tz,
        createdBy: msg.sender,
      };
      setHoraPgForChat(msg.chat, [...current, entry]);
      return msg.reply(
        `⏱️ *Horario recurrente creado*\n` +
        `• ID: \`${entry.id}\`\n` +
        `• Cada: *${formatDuration(intervalMs)}*\n` +
        `• Próximo aviso: *${formatInTimeZone(entry.at, tz)}* (\`${tz}\`)\n` +
        `• Etiqueta: ${label}`,
      );
    }

    // ── horarios (resumen unificado de todo lo programado) ───────────
    if (cmd === "horarios") {
      const ahora = formatInTimeZone(Date.now(), tz);
      const gp = msg.isGroup ? leerGroupSchedule(msg.chat) : [];
      const scheds = getSchedules(msg.chat);
      const ads = getAds(msg.chat);
      const pgs = getHoraPg(msg.chat);
      const rems = getReminders(msg.chat);
      const givs = getGiveaways(msg.chat);

      const blocks = [
        `🕒 *Horarios y automatizaciones del chat*`,
        `Zona: \`${tz}\` · Hora actual: *${ahora}*`,
      ];

      if (gp.length) {
        blocks.push(
          `\n*🔓/🔒 Apertura y cierre (${gp.length})*\n` +
          gp.map((e) => `• ${e.action === "abrir" ? "Abrir" : "Cerrar"} — *${formatInTimeZone(e.at, tz)}*`).join("\n"),
        );
      }
      if (scheds.length) {
        blocks.push(
          `\n*🗓️ Mensajes programados (${scheds.length})*\n` +
          scheds.map((s) => `• \`${s.id}\` (${formatInTimeZone(s.sendAt, tz)}) — ${s.message.slice(0, 50)}`).join("\n"),
        );
      }
      if (ads.length) {
        blocks.push(
          `\n*📢 Anuncios periódicos (${ads.length})*\n` +
          ads.map((a) => `• \`${a.id}\` cada *${formatDuration(a.intervalMs)}* — ${a.message.slice(0, 45)}`).join("\n"),
        );
      }
      if (pgs.length) {
        blocks.push(
          `\n*⏱️ Avisos horapg (${pgs.length})*\n` +
          pgs.map((h) => `• \`${h.id}\` cada *${formatDuration(h.intervalMs || 0)}* (próx. ${formatInTimeZone(h.at, tz)}) — ${h.label || "PG"}`).join("\n"),
        );
      }
      if (rems.length) {
        blocks.push(
          `\n*⏰ Recordatorios (${rems.length})*\n` +
          rems.slice(0, 10).map((r) => `• \`${r.id}\` en *${formatDuration(Math.max(0, r.sendAt - Date.now()))}* — ${r.message.slice(0, 45)}`).join("\n"),
        );
      }
      if (givs.length) {
        blocks.push(
          `\n*🎉 Sorteos activos (${givs.length})*\n` +
          givs.map((g) => `• \`${g.id}\` — *${g.prize}* (${g.participants.length} part., falta ${formatDuration(Math.max(0, g.endsAt - Date.now()))})`).join("\n"),
        );
      }

      if (!gp.length && !scheds.length && !ads.length && !pgs.length && !rems.length && !givs.length) {
        blocks.push(
          `\n📭 No hay tareas programadas en este chat.\n` +
          `_Comandos: ${usedPrefix}abrirgp, ${usedPrefix}fechargp, ${usedPrefix}schedule, ${usedPrefix}remind, ${usedPrefix}addads, ${usedPrefix}addhorapg, ${usedPrefix}sorteio_`,
        );
      }
      return msg.reply(blocks.join("\n"));
    }
  },
};
