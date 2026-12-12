/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
import {
  getVideoInfo,
  getVideoId,
  descargarVideoApis,
  prepararYtdlp,
  sanitizeFilename,
  esMp4Valido,
} from "#lib/play-fuentes";

import { execFile } from "node:child_process";
import { promisify } from "node:util";
import fs from "node:fs";
import path from "node:path";
import { resolveYtdlpBinary } from "#lib/fastFetch";

const execFileAsync = promisify(execFile);

async function buscarVideoYtdlp(query) {
  const bin = await resolveYtdlpBinary() || "yt-dlp";
  const cookiesPath = path.join(process.cwd(), "cookies.txt");
  const cookiesArgs = fs.existsSync(cookiesPath)
    ? ["--cookies", cookiesPath, "--js-runtimes", "node"]
    : [];
  const { stdout } = await execFileAsync(bin, [
    "--no-warnings", ...cookiesArgs,
    "--skip-download",
    "--no-playlist",
    "--dump-single-json",
    `ytsearch1:${query}`
  ], {
    timeout: 45000,
    maxBuffer: 4 * 1024 * 1024,
    env: process.env
  });

  const data = JSON.parse(stdout);
  const video = data.entries?.[0] || data;
  const id = video.id || getVideoId(video.webpage_url || video.url || "");

  if (!id) return null;

  return {
    videoId: id,
    url: `https://youtu.be/${id}`,
    title: video.title || query
  };
}

export default {
  name: "play2",
  aliases: ["mp4", "playvideo", "ytvideo", "ytmp4", "video"],
  category: "downloads",
  description: "Busca y descarga videos de YouTube en MP4 📹",
  usage: ".play2 <canción>",
  cooldown: 15,

  async handler(sock, ctx) {
    if (!ctx.arg) return "Uso: .play2 <nombre>";

    const q = ctx.arg.trim().replace(/^(play2|sp|spotify|spot)\s+/i, "").trim();
    if (!q) return "Uso: .play2 <nombre>";

    try {
      await sock.sendMessage(
        ctx.chatId,
        { text: `⏳ *Buscando y descargando video...*\n_${q}_` },
        { quoted: ctx.full }
      );

      await prepararYtdlp();

      const videoId = getVideoId(q);
      let info = await getVideoInfo(q, videoId);

      if (!info && !videoId) {
        info = await buscarVideoYtdlp(q);
      }

      if (!info) {
        throw new Error("No se encontró el video. Prueba con otro nombre.");
      }

      const url = info.url || (info.videoId ? `https://youtu.be/${info.videoId}` : "");
      if (!url) throw new Error("No se pudo obtener el enlace del video.");

      const resultado = await descargarVideoApis(url);
      const buffer = resultado?.buffer;

      if (!buffer?.length) throw new Error("La descarga no devolvió un video válido.");
      if (buffer.length > 400 * 1024 * 1024) {
        throw new Error("Video supera el límite de 400 MB.");
      }

      const titulo = sanitizeFilename(info.title || q).slice(0, 80) || "video";
      const comoDocumento = !esMp4Valido(buffer) || buffer.length > 16 * 1024 * 1024;

      await sock.sendMessage(
        ctx.chatId,
        {
          [comoDocumento ? "document" : "video"]: buffer,
          mimetype: "video/mp4",
          fileName: `${titulo}.mp4`,
          caption: `🎬 *${info.title || q}*\n${resultado.calidad ? `📺 Calidad: ${resultado.calidad}` : ""}`,
        },
        { quoted: ctx.full }
      );
    } catch (e) {
      return "❌ Error al descargar video: " + String(e?.message || e).slice(0, 300);
    }
  },
};
