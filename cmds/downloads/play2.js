/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
import { getVideoInfo, getVideoId, descargarVideoApis, prepararYtdlp, sanitizeFilename, esMp4Valido, descargarVideoYtdlp } from "#lib/play-fuentes";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import fs from "node:fs";
import { resolveYtdlpBinary } from "#lib/fastFetch";
import { getYtdlpEnv } from "#lib/ytdlp";
import { argsClienteYtdlp } from "#lib/ytdlp-cliente";
const execFileAsync = promisify(execFile);
function fmtDur(s){ if(!s) return "—"; if(typeof s==="string" && s.includes(":")) return s; s=Number(s); if(isNaN(s)) return "—"; const m=Math.floor(s/60), ss=String(s%60).padStart(2,"0"), h=Math.floor(m/60); return h?`${h}:${String(m%60).padStart(2,"0")}:${ss}`:`${m}:${ss}`; }
function fmtViews(v){ if(!v) return "—"; const n=Number(String(v).replace(/[^0-9]/g,"")); return isNaN(n)?String(v):n.toLocaleString("en-US"); }
/**
 * Argumentos comunes de yt-dlp: cookies centrales (y `--js-runtimes node`, que
 * argsClienteYtdlp ya mete cuando hay cookies.txt) sin duplicar la opción si la
 * versión instalada la escribió ya.
 *
 * Antes esto era `cookiesArgs()`, una copia a mano que solo ponía `--cookies`:
 * sin `--js-runtimes node` y sin `YTDLP_PLAYER_CLIENTS`, la búsqueda se quedaba
 * sin resolver en servidores donde el cliente por defecto de YouTube pide JS.
 */
function argsYtdlp(){
  const args = [...argsClienteYtdlp()];
  if (!args.includes("--js-runtimes") && process.execPath) args.push("--js-runtimes", "node");
  return args;
}
async function buscarVideoGura(query) {
  const endpoint = "https://api-gura-test.onrender.com/search/youtube?q=";
  const res = await fetch(endpoint + encodeURIComponent(query), {
    signal: AbortSignal.timeout(20000),
    headers: { "User-Agent": "Levi-MD/1.0" }
  });

  if (!res.ok) throw new Error(`Gura HTTP ${res.status}`);

  const data = await res.json();
  if (data?.status !== true || !Array.isArray(data.result)) return null;

  const palabras = query.toLowerCase().split(/\s+/).filter(w => w.length > 2);
  const lista = data.result.filter(v => v?.videoId || v?.link);
  if (!lista.length) return null;

  lista.sort((a, b) => {
    const score = v => palabras.filter(w =>
      String(v.title || "").toLowerCase().includes(w)
    ).length;
    return score(b) - score(a);
  });

  const v = lista[0];
  const id = v.videoId || getVideoId(v.link || "");
  if (!id) return null;

  return {
    videoId: id,
    url: v.link || `https://youtube.com/watch?v=${id}`,
    title: v.title || query,
    duration: v.duration || "—",
    channel: v.channel || "—",
    views: v.views || "—",
    thumbnail: v.imageUrl || `https://i.ytimg.com/vi/${id}/hqdefault.jpg`
  };
}

async function buscarVideoYtdlp(query){
  const bin = await resolveYtdlpBinary() || "yt-dlp";
  // `getYtdlpEnv()` fija TMPDIR/TMP/TEMP en bin/.tmp: el yt-dlp estático es un
  // one-file de PyInstaller que se autoextrae, y en un contenedor el /tmp del
  // sistema suele ser pequeño, noexec o limpiarse entre procesos (PYI-180).
  // Con `process.env` la extracción falla y la búsqueda vuelve null → el
  // comando decía «No se encontró el video» sin que YouTube tuviera la culpa.
  const env = getYtdlpEnv();
  let stdout;
  let errorConCookies = null;
  try{ ({ stdout } = await execFileAsync(bin, ["--no-warnings", ...argsYtdlp(), "--skip-download","--no-playlist","--flat-playlist","--dump-single-json", `ytsearch5:${query}`], { timeout: 45000, maxBuffer: 8*1024*1024, env })); }
  catch(e){
    // Reintento sin cookies: cookies caducadas no deben tumbar la búsqueda.
    errorConCookies = e;
    try{
      ({ stdout } = await execFileAsync(bin, ["--no-warnings", "--skip-download","--no-playlist","--flat-playlist","--dump-single-json", `ytsearch5:${query}`], { timeout: 45000, maxBuffer: 8*1024*1024, env }));
    }catch(e2){
      console.log("[PLAY2] búsqueda yt-dlp falló · con cookies:", String(errorConCookies?.stderr || errorConCookies?.message || errorConCookies).replace(/\s+/g," ").slice(0,300), "· sin cookies:", String(e2?.stderr || e2?.message || e2).replace(/\s+/g," ").slice(0,300));
      throw e2;
    }
  }
  const data = JSON.parse(stdout);
  const lista = data.entries?.filter(v=>v.id) || [data];
  if(!lista.length) return null;
  const palabras = query.toLowerCase().split(/\s+/).filter(w=>w.length>2);
  let video = lista[0], mejor=-1;
  for(const v of lista){ const tit=(v.title||"").toLowerCase(); let puntos=0; for(const w of palabras) if(tit.includes(w)) puntos++; if((v.duration||0)>3600) puntos-=3; if(puntos>mejor){ mejor=puntos; video=v; } }
  const id = video.id || getVideoId(video.webpage_url||video.url||"");
  if(!id) return null;
  return { videoId: id, url: `https://youtube.com/watch?v=${id}`, title: video.title||query, duration: video.duration, channel: video.channel||video.uploader||"—", views: video.view_count||video.views, thumbnail: video.thumbnail||video.thumbnails?.at(-1)?.url||`https://i.ytimg.com/vi/${id}/hqdefault.jpg` };
}
export default {
  name: "play2", aliases: ["mp4", "playvideo", "ytvideo", "ytmp4", "video"],
  category: "downloads", description: "Busca y descarga videos de YouTube en MP4 📹", usage: ".play2 <canción>", cooldown: 15,
  async handler(sock, ctx){
    try{ await sock.sendMessage(ctx.chatId, { react: { text: "📹", key: ctx.full.key } }); }catch{}
    let q = (ctx.arg||"").trim().replace(/^(play2|sp|spotify|spot)\s+/i,"").trim();
    if(!q || ["video","play2","mp4","ytvideo","ytmp4"].includes(q.toLowerCase())) return "Uso: .play2 <nombre>\nEjemplo: .play2 como olvidar el primer beso";
    try{
      await prepararYtdlp();
      const videoId = getVideoId(q);
      let info = null;
      if(videoId){
        info = await getVideoInfo(q, videoId).catch(()=>null);
        try{
          const bin = await resolveYtdlpBinary() || "yt-dlp";
          const { stdout } = await execFileAsync(bin, ["--no-warnings", ...argsYtdlp(), "--skip-download","--no-playlist","--dump-single-json", `https://youtube.com/watch?v=${videoId}`], { timeout: 45000, maxBuffer: 16*1024*1024, env: getYtdlpEnv() });
          const v = JSON.parse(stdout);
          info = { ...(info||{}), videoId, url: `https://youtube.com/watch?v=${videoId}`, title: v.title || info?.title, duration: v.duration, channel: v.channel || v.uploader, views: v.view_count, thumbnail: v.thumbnail || info?.thumbnail };
        }catch(e){ console.log("[PLAY2] info yt-dlp fallo", e.message); }
        if(!info?.title) info = await buscarVideoYtdlp(q).catch(()=>null);
      }
      else {
        info = await buscarVideoGura(q).catch(e => {
          console.log("[PLAY2] Gura búsqueda:", e.message);
          return null;
        });
        if (!info) info = await buscarVideoYtdlp(q).catch(()=>null);
      }
      if(!info) throw new Error("No se encontró el video.");
      const url = info.url || (info.videoId ? `https://youtube.com/watch?v=${info.videoId}` : "");
      if(!info.thumbnail && info.videoId) info.thumbnail = `https://i.ytimg.com/vi/${info.videoId}/hqdefault.jpg`;
      const titulo = info.title || q;
      const texto = `「✪」 ${titulo}\n\nⴵ Duración: ${fmtDur(info.duration)}\n✐ Canal: ${info.channel||info.uploader||"—"}\n👁 Vistas: ${fmtViews(info.views)}\n🜸 Link: ${url}\n\n📥 Descargando video...`;
      const descargaPromise = (async()=>{
        const r = await descargarVideoYtdlp(url);
        if (r?.buffer?.length) return { buffer: r.buffer, peso: r.buffer.length, calidad: r.calidad || "480p" };
        return await descargarVideoApis(url);
      })();
      try{ if(info.thumbnail) await sock.sendMessage(ctx.chatId, { image: { url: info.thumbnail }, caption: texto }, { quoted: ctx.full }); else throw new Error("sin thumb"); }catch{ await sock.sendMessage(ctx.chatId, { text: texto }, { quoted: ctx.full }); }
      const resultado = await descargaPromise;
      const nombre = sanitizeFilename(titulo).slice(0,80)||"video";
      if(resultado?.ruta){
        const comoDocumento = resultado.peso > 16*1024*1024;
        try{
          await sock.sendMessage(ctx.chatId, { [comoDocumento?"document":"video"]: fs.createReadStream(resultado.ruta), mimetype: "video/mp4", fileName: `${nombre}.mp4` }, { quoted: ctx.full });
        }finally{ fs.rmSync(resultado.ruta, { force: true }); }
        return;
      }
      const buffer = resultado?.buffer;
      if(!buffer?.length) throw new Error("La descarga no devolvió video.");
      const comoDocumento = !esMp4Valido(buffer) || buffer.length > 16*1024*1024;
      await sock.sendMessage(ctx.chatId, { [comoDocumento?"document":"video"]: buffer, mimetype: "video/mp4", fileName: `${nombre}.mp4` }, { quoted: ctx.full });
    }catch(e){ return "❌ Error al descargar video: " + String(e?.message||e).slice(0,300); }
  }
};
