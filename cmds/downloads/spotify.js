/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
import {
  getVideoInfo,
  getVideoId,
  obtenerAudioProcesado,
  prepararYtdlp,
  sanitizeFilename,
} from "#lib/play-fuentes";

export default {
  name: "spotify",
  aliases: ["sp", "spot", "spotifydl", "spotplay", "spdl"],
  category: "downloads",
  description: "Busca y descarga canciones en MP3 🎵",
  usage: ".sp <canción>",
  cooldown: 8,

  async handler(sock, ctx) {
    if (!ctx.arg) {
      return "Uso: `.sp Shakira`\nEj: `.sp Shakira Waka Waka`";
    }

    const q = ctx.arg.trim().replace(/^(spotify|sp|spot)\s+/i, "").trim();
    if (!q) return "Escribe el nombre de una canción.";

    try {
      await sock.sendMessage(
        ctx.chatId,
        { text: `⏳ *Procesando pista...*\n_${q}_` },
        { quoted: ctx.full }
      );

      await prepararYtdlp();

      const videoId = getVideoId(q);
      const info = await getVideoInfo(q, videoId);

      if (!info) {
        throw new Error("No se encontró la canción. Prueba con otro nombre.");
      }

      const url = info.url || (info.videoId
        ? `https://youtu.be/${info.videoId}`
        : "");

      if (!url) throw new Error("No se pudo obtener el enlace de la canción.");

      const title = info.title || q;
      const channel = info.author?.name || info.author || "YouTube Music";

      const procesado = await obtenerAudioProcesado({
        url,
        videoId: videoId || getVideoId(url) || info.videoId,
        title,
        channel,
        duration: info.timestamp || info.duration || "0:00",
      });

      if (!procesado?.buffer?.length) {
        throw new Error("No se pudo procesar el audio.");
      }

      const nombre = `${sanitizeFilename(title)}.mp3`;
      const payload = {
        audio: procesado.buffer,
        mimetype: "audio/mpeg",
        fileName: nombre,
        ptt: false,
      };

      if (procesado.seconds > 0) payload.seconds = procesado.seconds;

      await sock.sendMessage(ctx.chatId, payload, { quoted: ctx.full });
    } catch (e) {
      return "❌ Error .sp: " + String(e?.message || e).slice(0, 300);
    }
  },
};
