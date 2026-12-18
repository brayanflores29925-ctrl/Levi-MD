import { getVideoInfo, getVideoId, descargarVideoApis, prepararYtdlp, sanitizeFilename, esMp4Valido } from "#lib/play-fuentes";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import fs from "node:fs";
import path from "node:path";
import { resolveYtdlpBinary } from "#lib/fastFetch";
const execFileAsync = promisify(execFile);
function fmtDur(s){ if(!s) return "—"; if(typeof s==="string" && s.includes(":")) return s; s=Number(s); if(isNaN(s)) return "—"; const m=Math.floor(s/60), ss=String(s%60).padStart(2,"0"), h=Math.floor(m/60); return h?`${h}:${String(m%60).padStart(2,"0")}:${ss}`:`${m}:${ss}`; }
function fmtViews(v){ if(!v) return "—"; const n=Number(String(v).replace(/[^0-9]/g,"")); return isNaN(n)?String(v):n.toLocaleString("en-US"); }
function cookiesArgs(){ const p = path.join(process.cwd(), "cookies.txt"); return fs.existsSync(p) ? ["--cookies", p] : []; }
async function buscarVideoYtdlp(query){
  const bin = await resolveYtdlpBinary() || "yt-dlp";
  let stdout;
  try{ ({ stdout } = await execFileAsync(bin, ["--no-warnings", ...cookiesArgs(), "--skip-download","--no-playlist","--flat-playlist","--dump-single-json", `ytsearch5:${query}`], { timeout: 45000, maxBuffer: 8*1024*1024, env: process.env })); }
  catch(e){ ({ stdout } = await execFileAsync(bin, ["--no-warnings", "--skip-download","--no-playlist","--flat-playlist","--dump-single-json", `ytsearch5:${query}`], { timeout: 45000, maxBuffer: 8*1024*1024, env: process.env })); }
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
          const { stdout } = await execFileAsync(bin, ["--no-warnings", ...cookiesArgs(), "--skip-download","--no-playlist","--dump-single-json", `https://youtube.com/watch?v=${videoId}`], { timeout: 45000, maxBuffer: 16*1024*1024, env: process.env });
          const v = JSON.parse(stdout);
          info = { ...(info||{}), videoId, url: `https://youtube.com/watch?v=${videoId}`, title: v.title || info?.title, duration: v.duration, channel: v.channel || v.uploader, views: v.view_count, thumbnail: v.thumbnail || info?.thumbnail };
        }catch(e){ console.log("[PLAY2] info yt-dlp fallo", e.message); }
        if(!info?.title) info = await buscarVideoYtdlp(q).catch(()=>null);
      }
      else info = await buscarVideoYtdlp(q).catch(()=>null);
      if(!info) throw new Error("No se encontró el video.");
      const url = info.url || (info.videoId ? `https://youtube.com/watch?v=${info.videoId}` : "");
      if(!info.thumbnail && info.videoId) info.thumbnail = `https://i.ytimg.com/vi/${info.videoId}/hqdefault.jpg`;
      const titulo = info.title || q;
      const texto = `「✪」 ${titulo}\n\nⴵ Duración: ${fmtDur(info.duration)}\n✐ Canal: ${info.channel||info.uploader||"—"}\n👁 Vistas: ${fmtViews(info.views)}\n🜸 Link: ${url}\n\n📥 Descargando video...`;
      const descargaPromise = (async()=>{
        // 1) yt-dlp + cookies a archivo: WhatsApp admite documento hasta 2GB
        const dir = path.join(process.cwd(), "cache", "play-video");
        fs.mkdirSync(dir, { recursive: true });
        const salida = path.join(dir, `${info.videoId || Date.now()}.%(ext)s`);
        try{
          const bin2 = await resolveYtdlpBinary()||"yt-dlp";
          await execFileAsync(bin2, ["--no-warnings", ...cookiesArgs(), "--no-playlist",
            "-f","bv*[height<=360][ext=mp4]+ba[ext=m4a]/18/bv*[height<=360]+ba/b[height<=360]/b",
            "--merge-output-format","mp4","--max-filesize","2G","-o",salida,url],
            { timeout: 30*60*1000, maxBuffer: 16*1024*1024, env: process.env });
          const archivo = fs.readdirSync(dir).find(f => f.startsWith(info.videoId || "") && /\.(mp4|mkv|webm)$/i.test(f));
          if(archivo){
            const ruta = path.join(dir, archivo);
            const peso = fs.statSync(ruta).size;
            if(peso > 2*1024*1024*1024){ fs.rmSync(ruta,{force:true}); throw new Error(`Pesa ${(peso/1073741824).toFixed(2)} GB, pasa los 2 GB que admite WhatsApp como documento.`); }
            return { ruta, peso, calidad: "360p" };
          }
          throw new Error("yt-dlp no dejo archivo");
        }catch(e){
          if(String(e.message).includes("2 GB")) throw e;
          console.log("[PLAY2] yt-dlp con cookies fallo, probando API", e.message);
        }
        // 2) Fallback API, solo si yt-dlp fallo de verdad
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
