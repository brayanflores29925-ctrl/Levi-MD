/**
 * Levi-MD - base Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
// Anuncios periódicos y sorteos interactivos (5 comandos):
// addads, listads, rmads, sorteio, giveaway

import {
  addAd,
  getAds,
  removeAd,
  addGiveaway,
  getGiveaways,
  parseDurationMs,
  formatDuration,
  iniciarProgramador,
} from "#lib/scheduler";
import { soloDigitos } from "#lib/owner-check";

export default {
  command: ["addads", "listads", "rmads", "sorteio", "giveaway"],
  category: "group",
  description: "Gestiona anuncios automáticos y sorteos interactivos en el grupo.",
  usage: ".addads mensaje|intervalo · .listads · .rmads ID · .sorteio premio|tiempo · .giveaway premio|tiempo|minComandos|ganadores",
  groupOnly: true,
  isAdmin: true,
  async run({ msg, sock, command, args, usedPrefix }) {
    iniciarProgramador(sock);
    const cmd = String(command || "").toLowerCase();
    const raw = args.join(" ").trim();

    if (cmd === "addads") {
      const [mensaje, intervaloRaw] = raw.split("|").map((s) => (s || "").trim());
      if (!mensaje || !intervaloRaw) {
        return msg.reply(
          `📢 *Crear anuncio periódico*\n` +
          `Uso: *${usedPrefix}addads mensaje | intervalo*\n` +
          `Ejemplos:\n` +
          `• *${usedPrefix}addads Recuerden leer las reglas | 2h*\n` +
          `• *${usedPrefix}addads Sigue nuestro canal | 30m*`,
        );
      }
      const intervalMs = parseDurationMs(intervaloRaw);
      if (!intervalMs || intervalMs < 5 * 60_000) {
        return msg.reply("⚠️ Intervalo inválido. Usa mínimo `5m` para evitar spam (ej. `15m`, `2h`, `1d`).");
      }
      if (intervalMs > 30 * 86_400_000) {
        return msg.reply("⚠️ El intervalo máximo permitido es `30d`.");
      }
      const item = addAd({ chatId: msg.chat, message: mensaje.slice(0, 1500), intervalMs, createdBy: msg.sender });
      return msg.reply(
        `📢 *Anuncio programado*\n` +
        `• ID: \`${item.id}\`\n` +
        `• Intervalo: cada *${formatDuration(intervalMs)}*\n` +
        `• Mensaje: ${item.message}`,
      );
    }

    if (cmd === "listads") {
      const items = getAds(msg.chat);
      if (!items.length) {
        return msg.reply(`📭 No hay anuncios activos en este grupo.\nCrea uno con *${usedPrefix}addads mensaje | 2h*`);
      }
      const lines = items.map((a, i) => {
        const falta = Math.max(0, a.nextAt - Date.now());
        const preview = a.message.length > 60 ? a.message.slice(0, 60) + "…" : a.message;
        return `${i + 1}. ID: \`${a.id}\` · cada *${formatDuration(a.intervalMs)}* (próx. en ${formatDuration(falta)})\n   _${preview}_`;
      });
      return msg.reply(`📢 *Anuncios activos (${items.length})*\n\n${lines.join("\n\n")}\n\n_Quitar: ${usedPrefix}rmads ID_`);
    }

    if (cmd === "rmads") {
      const id = (args[0] || "").trim();
      if (!id) return msg.reply(`Uso: *${usedPrefix}rmads <ID>* (consulta los IDs con *${usedPrefix}listads*).`);
      const ok = removeAd(id, msg.chat);
      if (!ok) return msg.reply(`❌ No encontré ningún anuncio con ID \`${id}\` en este grupo.`);
      return msg.reply(`🗑️ Anuncio \`${id}\` eliminado correctamente.`);
    }

    if (cmd === "sorteio" || cmd === "giveaway") {
      if (!raw || raw.toLowerCase() === "lista" || raw.toLowerCase() === "list") {
        const activos = getGiveaways(msg.chat);
        if (raw.toLowerCase() === "lista" || raw.toLowerCase() === "list") {
          if (!activos.length) return msg.reply("📭 No hay sorteos activos en este grupo.");
          const lines = activos.map((g) => {
            const falta = Math.max(0, g.endsAt - Date.now());
            return `• \`${g.id}\` — *${g.prize}* · ${g.participants.length} part. · termina en ${formatDuration(falta)}` +
              (g.minMsgs ? ` (mín. ${g.minMsgs} comandos)` : "");
          });
          return msg.reply(`🎉 *Sorteos activos (${activos.length})*\n\n${lines.join("\n")}`);
        }
        return msg.reply(
          cmd === "sorteio"
            ? `🎉 *Crear sorteo rápido*\nUso: *${usedPrefix}sorteio premio | tiempo*\nEjemplo: *${usedPrefix}sorteio Nitro 1 mes | 10m*\n\n_Los miembros participan reaccionando con ✅ al mensaje._`
            : `🎁 *Crear giveaway con condiciones*\nUso: *${usedPrefix}giveaway premio | tiempo | condición [| ganadores]*\nEjemplos:\n• *${usedPrefix}giveaway VIP | 1h | activos:10*\n• *${usedPrefix}giveaway Tarjeta | 30m | 20 | 2*\n• *${usedPrefix}giveaway lista*`,
        );
      }

      const parts = raw.split("|").map((s) => s.trim());
      const prize = parts[0];
      const durRaw = parts[1];
      const condRaw = (parts[2] || "").toLowerCase();
      const winnersRaw = parseInt(parts[3] || "", 10);

      if (!prize || !durRaw) {
        return msg.reply(`⚠️ Separa premio y tiempo con \`|\`.\nEjemplo: *${usedPrefix}${cmd} Premio | 15m*`);
      }
      const durMs = parseDurationMs(durRaw);
      if (!durMs || durMs < 15_000 || durMs > 14 * 86_400_000) {
        return msg.reply("⚠️ Duración inválida (mínimo `15s`, máximo `14d`). Ej: `5m`, `1h`, `1d`.");
      }

      let minMsgs = 0;
      let conditionNote = "";
      if (cmd === "giveaway" && condRaw) {
        const num = parseInt(condRaw.replace(/\D/g, ""), 10);
        if (condRaw.includes("activ") && !Number.isFinite(num)) {
          minMsgs = 10;
          conditionNote = "Solo miembros activos (≥10 comandos usados)";
        } else if (Number.isFinite(num) && num > 0) {
          minMsgs = num;
          conditionNote = `Mínimo ${num} comandos registrados`;
        } else {
          conditionNote = parts[2];
        }
      }
      const winnersCount = Number.isFinite(winnersRaw) ? Math.max(1, Math.min(10, winnersRaw)) : 1;

      const hostNum = soloDigitos(msg.sender) || msg.sender.split("@")[0];
      const endsAt = Date.now() + durMs;
      const texto = [
        cmd === "giveaway" ? "🎁 *GIVEAWAY INICIADO*" : "🎉 *SORTEO INICIADO*",
        "",
        `🏆 *Premio:* ${prize}`,
        `⏳ *Duración:* ${formatDuration(durMs)}`,
        winnersCount > 1 ? `👑 *Ganadores:* ${winnersCount}` : null,
        conditionNote ? `📋 *Condición:* ${conditionNote}` : null,
        `👤 *Organiza:* @${hostNum}`,
        "",
        "👉 *Reacciona con ✅ o 🎉 a ESTE mensaje para participar.*",
      ].filter(Boolean).join("\n");

      const sent = await sock.sendMessage(msg.chat, { text: texto, mentions: [msg.sender] }, { quoted: msg });
      addGiveaway({
        chatId: msg.chat,
        messageId: sent?.key?.id || "",
        prize: prize.slice(0, 300),
        endsAt,
        minMsgs,
        winnersCount,
        kind: cmd,
        createdBy: msg.sender,
      });
      if (sent?.key) {
        await sock.sendMessage(msg.chat, { react: { text: "✅", key: sent.key } }).catch(() => {});
      }
      return;
    }
  },
};
