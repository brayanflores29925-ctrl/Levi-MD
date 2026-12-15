import { getVideoId, prepararYtdlp, sanitizeFilename } from "#lib/play-fuentes";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import fs from "node:fs";
import path from "node:path";
import { resolveYtdlpBinary } from "#lib/fastFetch";
const execFileAsync = promisify(execFile);

function fmtDur(s){ if(!s) return "—"; s=Number(s); if(isNaN(s)) return "—"; const m=Math.floor(s/60), ss=String(s%60).padStart(2,"0"), h=Math.floor(m/60); return h?`${h}:${String(m%60).padStart(2,"0")}:${ss}`:`${m}:${ss}`; }

export default {
  name: "pelicula",
  aliases: ["pelis", "movie", "film", "largo"],
  category: "downloads",
  description: "Descarga videos largos / películas de YouTube 🎬",
  usage: ".pelicula <nombre o link>",
  cooldown: 30,
  async handler(sock, ctx){
    try{ await sock.sendMessage(ctx.chatId, { react: { text: "🎬", key: ctx.full.key } }); }catch{}
    let q = (ctx.arg||"").trim();
    if(!q) return "Uso: .pelicula <nombre o link>\nEjemplo: .pelicula avatar 2 completa";
    try{
      await prepararYtdlp();
      const bin = await resolveYtdlpBinary() || "yt-dlp";
      const cookiesPath = path.join(process.cwd(), "cookies.txt");
      const cArgs = [...(fs.existsSync(cookiesPath) ? ["--cookies", cookiesPath] : []), "--extractor-args", "youtube:player_client=android,ios", "--impersonate", "chrome"];
      const videoId = getVideoId(q);
      const target = videoId ? `https://youtube.com/watch?v=${videoId}` : `ytsearch1:${q}`;
      // 1. Info sin castigar duracion larga
      let stdoutInfo;
      try{ ({ stdout: stdoutInfo } = await execFileAsync(bin, ["--no-warnings", ...cArgs, "--skip-download","--no-playlist","--dump-single-json", target], { timeout: 60000, maxBuffer: 8*1024*1024 })); }
      catch{ ({ stdout: stdoutInfo } = await execFileAsync(bin, ["--no-warnings", "--extractor-args", "youtube:player_client=android", "--skip-download","--no-playlist","--dump-single-json", target], { timeout: 60000, maxBuffer: 8*1024*1024 })); }
      const data = JSON.parse(stdoutInfo);
      const video = data.entries?.[0] || data;
      const id = video.id || videoId;
      if(!id) throw new Error("No se encontró la película.");
      const url = `https://youtube.com/watch?v=${id}`;
      const titulo = video.title || q;
      const thumb = video.thumbnail || `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
      const texto = `「✪」 ${titulo}\n\n🎬 Película / Video largo\nⴵ Duración: ${fmtDur(video.duration)}\n✐ Canal: ${video.channel||video.uploader||"—"}\n🜸 Link: ${url}\n\n📥 Descargando película, puede tardar... no pidas otra hasta que termine.`;
      try{ await sock.sendMessage(ctx.chatId, { image: { url: thumb }, caption: texto }, { quoted: ctx.full }); }catch{ await sock.sendMessage(ctx.chatId, { text: texto }, { quoted: ctx.full }); }
      // 2. Descargar directo con yt-dlp, como documento, hasta 2GB (limite WhatsApp)
      const tmpDir = path.join(process.cwd(), "tmp");
      if(!fs.existsSync(tmpDir)) fs.mkdirSync(tmpDir, { recursive: true });
      const nombre = sanitizeFilename(titulo).slice(0,60) || "pelicula";
      const outPath = path.join(tmpDir, `${nombre}-${id}.mp4`);
      await execFileAsync(bin, ["--no-warnings", ...cArgs, "-f", "best[ext=mp4]/best", "--no-playlist", "-o", outPath, url], { timeout: 30*60*1000, maxBuffer: 1024*1024*1024 });
      const stat = fs.statSync(outPath);
      if(stat.size > 2*1024*1024*1024) { fs.unlinkSync(outPath); throw new Error("Pesa más de 2GB, WhatsApp no lo deja mandar. Bajalo con el link."); }
      await sock.sendMessage(ctx.chatId, { document: fs.readFileSync(outPath), mimetype: "video/mp4", fileName: `${nombre}.mp4`, caption: `🎬 ${titulo}` }, { quoted: ctx.full });
      try{ fs.unlinkSync(outPath); }catch{}
    }catch(e){ return "❌ Error película: " + String(e?.message||e).slice(0,300); }
  }
};
