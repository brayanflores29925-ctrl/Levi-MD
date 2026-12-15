import { getVideoInfo, getVideoId, descargarVideoApis, prepararYtdlp, sanitizeFilename } from "#lib/play-fuentes";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import fs from "node:fs";
import path from "node:path";
import { resolveYtdlpBinary } from "#lib/fastFetch";
const execFileAsync = promisify(execFile);
function fmtDur(s){ if(!s) return "—"; s=Number(s); if(isNaN(s)) return "—"; const m=Math.floor(s/60), ss=String(s%60).padStart(2,"0"), h=Math.floor(m/60); return h?`${h}:${String(m%60).padStart(2,"0")}:${ss}`:`${m}:${ss}`; }
export default {
  name: "pelicula", aliases: ["pelis","movie","film","largo"], category: "downloads",
  description: "Descarga videos largos / películas 🎬", usage: ".pelicula <nombre o link>", cooldown: 30,
  async handler(sock, ctx){
    try{ await sock.sendMessage(ctx.chatId, { react: { text: "🎬", key: ctx.full.key } }); }catch{}
    let q = (ctx.arg||"").trim();
    if(!q) return "Uso: .pelicula <nombre o link>\nEjemplo: .pelicula avatar 2 completa";
    try{
      await prepararYtdlp();
      const videoId = getVideoId(q);
      // 1. Buscar por APIs, NO por yt-dlp (asi no pide login)
      let info = null;
      if(videoId) info = await getVideoInfo(q, videoId).catch(()=>null);
      if(!info?.title){
        // buscar por nombre con getVideoInfo directo
        info = await getVideoInfo(q, null).catch(()=>null);
      }
      if(!info?.title) throw new Error("No se encontró la película. Probá con el link directo de YouTube.");
      const url = info.url || `https://youtube.com/watch?v=${info.videoId}`;
      const titulo = info.title || q;
      const thumb = info.thumbnail || (info.videoId ? `https://i.ytimg.com/vi/${info.videoId}/hqdefault.jpg` : null);
      const texto = `「✪」 ${titulo}\n\n🎬 Película / Video largo\nⴵ Duración: ${fmtDur(info.duration)}\n✐ Canal: ${info.channel||info.uploader||"—"}\n🜸 Link: ${url}\n\n📥 Descargando película en 480p para que quepa, puede tardar...`;
      try{ if(thumb) await sock.sendMessage(ctx.chatId, { image: { url: thumb }, caption: texto }, { quoted: ctx.full }); else throw new Error("x"); }catch{ await sock.sendMessage(ctx.chatId, { text: texto }, { quoted: ctx.full }); }
      // 2. Descargar por APIs primero (las mismas que usa play2 y si funcionan)
      let buffer = null;
      try{ const r = await descargarVideoApis(url); buffer = r?.buffer; }catch(e){ console.log("[PELICULA] API fallo, intento yt-dlp", e.message); }
      // 3. Si API no pudo (pelicula muy larga), yt-dlp como ultimo intento con cliente android + po_token
      if(!buffer?.length){
        const bin = await resolveYtdlpBinary() || "yt-dlp";
        const cookiesPath = path.join(process.cwd(), "cookies.txt");
        const cArgs = fs.existsSync(cookiesPath) ? ["--cookies", cookiesPath] : [];
        process.env.TMPDIR = path.join(process.cwd(), "tmp");
        const tmpDir = path.join(process.cwd(), "tmp"); if(!fs.existsSync(tmpDir)) fs.mkdirSync(tmpDir, {recursive:true});
        const nombreTmp = sanitizeFilename(titulo).slice(0,60)||"pelicula";
        const outPath = path.join(tmpDir, `${nombreTmp}-${info.videoId}.mp4`);
        await execFileAsync(bin, ["--no-warnings", ...cArgs, "--extractor-args", "youtube:player_client=android,ios,web", "--no-playlist", "--paths", "temp:"+path.join(process.cwd(),"tmp"), "-f", "18/best[height<=480][ext=mp4]/best[height<=480]/best", "-o", outPath, url], { timeout: 30*60*1000, maxBuffer: 1024*1024*1024 });
        const stat = fs.statSync(outPath);
        if(stat.size > 2*1024*1024*1024){ try{fs.unlinkSync(outPath);}catch{} throw new Error("Pesa más de 2GB, WhatsApp no lo deja mandar."); }
        await sock.sendMessage(ctx.chatId, { document: fs.readFileSync(outPath), mimetype: "video/mp4", fileName: `${nombreTmp}.mp4`, caption: `🎬 ${titulo}` }, { quoted: ctx.full });
        try{ fs.unlinkSync(outPath); }catch{}
        return;
      }
      // Si vino por API, mandarlo como documento
      const nombre = sanitizeFilename(titulo).slice(0,60)||"pelicula";
      await sock.sendMessage(ctx.chatId, { document: buffer, mimetype: "video/mp4", fileName: `${nombre}.mp4`, caption: `🎬 ${titulo}` }, { quoted: ctx.full });
    }catch(e){ return "❌ Error película: " + String(e?.message||e).slice(0,300); }
  }
};
