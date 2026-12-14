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

function fmtDur(s){
  if(!s) return "—";
  if(typeof s === "string" && s.includes(":")) return s;
  s = Number(s); if(isNaN(s)) return "—";
  const m = Math.floor(s/60), ss = String(s%60).padStart(2,"0");
  const h = Math.floor(m/60);
  return h ? `${h}:${String(m%60).padStart(2,"0")}:${ss}` : `${m}:${ss}`;
}
function fmtViews(v){
  if(!v) return "—";
  const n = Number(String(v).replace(/[^0-9]/g,""));
  return isNaN(n) ? String(v) : n.toLocaleString("en-US");
}
async function buscarVideoYtdlp(query) {
  const bin = await resolveYtdlpBinary() || "yt-dlp";
  const cookiesPath = path.join(process.cwd(), "cookies.txt");
  const cookiesArgs = fs.existsSync(cookiesPath) ? ["--cookies", cookiesPath, "--js-runtimes", "node"] : [];
  const { stdout } = await execFileAsync(bin, [
    "--no-warnings", ...cookiesArgs,
    "--skip-download","--no-playlist","--dump-single-json",
    `ytsearch1:${query}`
  ], { timeout: 45000, maxBuffer: 4*1024*1024, env: process.env });
  const data = JSON.parse(stdout);
  const video = data.entries?.[0] || data;
  const id = video.id || getVideoId(video.webpage_url || video.url || "");
  if (!id) return null;
  return {
    videoId: id,
    url: `https://youtube.com/watch?v=${id}`,
    title: video.title || query,
    duration: video.duration,
    channel: video.channel || video.uploader || video.channel_id || "—",
    views: video.view_count || video.views,
    thumbnail: video.thumbnail || video.thumbnails?.at(-1)?.url || `https://i.ytimg.com/vi/${id}/hqdefault.jpg`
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
    try { await sock.sendMessage(ctx.chatId, { react: { text: "📹", key: ctx.full.key } }); } catch {}
    try { await sock.sendMessage(ctx.chatId, { react: { text: "📺", key: ctx.full.key } }); } catch {}
    if (!ctx.arg) return "Uso: .play2 <nombre>";
    const q = ctx.arg.trim().replace(/^(play2|sp|spotify|spot)\s+/i, "").trim();
    if (!q) return "Uso: .play2 <nombre>";
    try {
      await prepararYtdlp();
      const videoId = getVideoId(q);
      // RAPIDO: 1 sola busqueda. Si es link, usa esa info, si es texto busca con yt-dlp
      let info = null;
      if (videoId) {
        info = await getVideoInfo(q, videoId).catch(()=>null);
        if (!info?.title) info = await buscarVideoYtdlp(q).catch(()=>null);
      } else {
        info = await buscarVideoYtdlp(q).catch(()=>null);
      }
      if (!info) throw new Error("No se encontró el video. Prueba con otro nombre.");
      const url = info.url || (info.videoId ? `https://youtube.com/watch?v=${info.videoId}` : "");
      // Siempre foto, aunque la API no la de
      if (!info.thumbnail && info.videoId) info.thumbnail = `https://i.ytimg.com/vi/${info.videoId}/hqdefault.jpg`;
      if (!info.thumbnail && url.includes("v=")) info.thumbnail = `https://i.ytimg.com/vi/${url.split("v=")[1].split("&")[0]}/hqdefault.jpg`;
      if (!url) throw new Error("No se pudo obtener el enlace del video.");
      const titulo = info.title || q;
      const texto = `「✪」 ${titulo}\n\nⴵ Duración: ${fmtDur(info.duration)}\n✐ Canal: ${info.channel || info.uploader || "—"}\n👁 Vistas: ${fmtViews(info.views)}\n🜸 Link: ${url}\n\n📥 Descargando video...`;
      // RAPIDO: empieza a descargar ANTES de mandar la foto
      const descargaPromise = descargarVideoApis(url);
      // 1. Tarjeta con foto + info
      try {
        if (info.thumbnail) {
          await sock.sendMessage(ctx.chatId, { image: { url: info.thumbnail }, caption: texto }, { quoted: ctx.full });
        } else throw new Error("sin thumb");
      } catch { await sock.sendMessage(ctx.chatId, { text: texto }, { quoted: ctx.full }); }
      // 2. Esperar la descarga que ya iba en paralelo
      const resultado = await descargaPromise;
      const buffer = resultado?.buffer;
      if (!buffer?.length) throw new Error("La descarga no devolvió un video válido.");
      if (buffer.length > 400*1024*1024) throw new Error("Video supera el límite de 400 MB.");
      const nombre = sanitizeFilename(titulo).slice(0,80) || "video";
      const comoDocumento = !esMp4Valido(buffer) || buffer.length > 16*1024*1024;
      await sock.sendMessage(ctx.chatId, {
        [comoDocumento ? "document" : "video"]: buffer,
        mimetype: "video/mp4",
        fileName: `${nombre}.mp4`,
      }, { quoted: ctx.full });
    } catch (e) {
      return "❌ Error al descargar video: " + String(e?.message || e).slice(0,300);
    }
  },
};
