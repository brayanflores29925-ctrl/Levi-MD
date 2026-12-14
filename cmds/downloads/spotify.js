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

/** yt-dlp dice «Sign in to confirm you're not a bot» cuando la IP está marcada. */
const esBloqueoYoutube = e => /sign in to confirm|not a bot|cookies/i.test(String(e?.message || e));

const mensajeDeError = e => {
  if (esBloqueoYoutube(e)) {
    return "❌ YouTube está pidiendo verificación para esta IP.\n" +
      "> Coloca un `cookies.txt` (formato Netscape, exportado de tu navegador) en la raíz " +
      "del bot y vuelve a intentar. En una red doméstica normalmente no pasa.";
  }
  return "❌ Error .sp: " + String(e?.message || e).slice(0, 300);
};

const conTimeout = (promesa, ms, mensaje) => Promise.race([
  promesa,
  new Promise((_, rej) => setTimeout(() => rej(new Error(mensaje)), ms))
]);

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
      await conTimeout(prepararYtdlp(), 15000, "yt-dlp tardó mucho, intenta de nuevo.");

      const videoId = getVideoId(q);
      const info = await conTimeout(getVideoInfo(q, videoId), 25000, "No respondió la búsqueda, intenta con otro nombre.");

      if (!info) {
        throw new Error("No se encontró la canción. Prueba con otro nombre.");
      }

      const url = info.url || (info.videoId
        ? `https://youtu.be/${info.videoId}`
        : "");

      if (!url) throw new Error("No se pudo obtener el enlace de la canción.");

      const title = info.title || q;
      const channel = info.author?.name || info.author || "YouTube Music";
      const duration = info.timestamp || info.duration || "0:00";
      let cover = info.thumbnail || info.thumb || info.image || null;
      if (typeof cover === 'object' && cover) cover = cover.url || cover.src || null;
      if (typeof cover !== 'string' || !cover.startsWith('http')) cover = null;
      const seconds = info.seconds || 0;

      // 2. SEGUNDO MENSAJE - RESULTADO CON FOTO + DATOS
      const textoResultado = `🎵 *${title}*\n\n` +
        `👤 Artista: ${channel}\n` +
        `⏱️ Duración: ${duration}\n` +
        `🎧 Plataforma: Spotify / YouTube Music\n` +
        `🔗 Enlace: ${url}\n` +
        `` +
        `❦ Levi-MD`;

      if (cover) {
        try {
          await sock.sendMessage(ctx.chatId, {
            image: { url: cover },
            caption: textoResultado,
            
          }, { quoted: ctx.full });
        } catch {
          await sock.sendMessage(ctx.chatId, { text: textoResultado }, { quoted: ctx.full });
        }
      } else {
        await sock.sendMessage(ctx.chatId, { text: textoResultado }, { quoted: ctx.full });
      }

      // 3. AUDIO
      const procesado = await conTimeout(obtenerAudioProcesado({
        url,
        videoId: videoId || getVideoId(url) || info.videoId,
        title,
        channel,
        duration: duration,
      }), 90000, "Tardó mucho descargando el audio, intenta de nuevo.");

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
      else if (seconds > 0) payload.seconds = seconds;

      await sock.sendMessage(ctx.chatId, payload, { quoted: ctx.full });
    } catch (e) {
      await sock.sendMessage(ctx.chatId, { text: mensajeDeError(e) }, { quoted: ctx.full });
    }
  },
};
