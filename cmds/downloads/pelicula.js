/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
import { getVideoInfo, getVideoId, descargarVideoApis, sanitizeFilename } from "#lib/play-fuentes";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import fs from "node:fs";
import path from "node:path";
import { resolveYtdlpBinary } from "#lib/fastFetch";
const execFileAsync = promisify(execFile);
function fmtDur(s){ if(!s) return "—"; s=Number(s); if(isNaN(s)) return "—"; const m=Math.floor(s/60), ss=String(s%60).padStart(2,"0"), h=Math.floor(m/60); return h?`${h}:${String(m%60).padStart(2,"0")}:${ss}`:`${m}:${ss}`; }
function cookiesArgs(){ const p = path.join(process.cwd(), "cookies.txt"); return fs.existsSync(p) ? ["--cookies", p] : []; }
export default {
  name: "pelicula", aliases: ["pelis","movie","film","largo","película","peliculas","películas"], category: "downloads",
  description: "Busca películas 🎬", usage: ".pelicula <nombre o link>", cooldown: 5,
  async handler(sock, ctx){
    try{ await sock.sendMessage(ctx.chatId, { react: { text: "🎬", key: ctx.full.key } }); }catch{}
    let q = (ctx.arg||"").trim();
    if(!q) return "Uso: .pelicula <nombre>\nEjemplo: .pelicula la rosa de guadalupe";
    await sock.sendMessage(ctx.chatId, { text: `🔎 Buscando: ${q}...` }, { quoted: ctx.full });
    try{
      const videoId = getVideoId(q);
      let info = null;
      if(videoId) info = await getVideoInfo(q, videoId).catch(()=>null);
      if(!info?.title) info = await getVideoInfo(q, null).catch(()=>null);
      if(!info?.title) return "❌ No encontré nada con: " + q + "\nProbá con el link directo de YouTube.";
      const url = info.url || `https://youtube.com/watch?v=${info.videoId}`;
      const titulo = info.title || q;
      const thumb = info.thumbnail || (info.videoId ? `https://i.ytimg.com/vi/${info.videoId}/hqdefault.jpg` : null);
      const texto = `⬛ CINE\n\n✿ Búsqueda › ${q}\n✿ Encontrado › ${titulo}\nⴵ Duración: ${fmtDur(info.duration)}\n✐ Canal: ${info.channel||info.uploader||"—"}\n\n📥 Descargando película en 480p, puede tardar unos minutos...`;
      try{ if(thumb) await sock.sendMessage(ctx.chatId, { image: { url: thumb }, caption: texto }, { quoted: ctx.full }); else throw new Error("x"); }catch{ await sock.sendMessage(ctx.chatId, { text: texto }, { quoted: ctx.full }); }
      let buffer = null;
      // 1) yt-dlp + cookies (igual que .play) - primero, no API
      try{
        const bin = await resolveYtdlpBinary()||"yt-dlp";
        const { stdout } = await execFileAsync(bin, ["--no-warnings", ...cookiesArgs(), "-f","22/best[height<=480][ext=mp4]/best[ext=mp4]/best","-o","-",url], { timeout: 180000, maxBuffer: 500*1024*1024, encoding: "buffer", env: process.env });
        if(stdout?.length) buffer = Buffer.from(stdout);
      }catch(e){ console.log("[PELICULA] yt-dlp fallo, probando API", e.message); }
      // 2) Fallback API
      if(!buffer?.length){ try{ const r = await descargarVideoApis(url); buffer = r?.buffer; }catch(e){ console.log("[PELICULA] API fallo", e.message); } }
      if(!buffer?.length) return "❌ No pude descargar esa película ni con yt-dlp ni con API. Probá con otro link o con .play2";
      const nombre = sanitizeFilename(titulo).slice(0,60)||"pelicula";
      await sock.sendMessage(ctx.chatId, { document: buffer, mimetype: "video/mp4", fileName: `${nombre}.mp4`, caption: `🎬 ${titulo}` }, { quoted: ctx.full });
    }catch(e){ return "❌ Error película: " + String(e?.message||e).slice(0,300); }
  }
};
