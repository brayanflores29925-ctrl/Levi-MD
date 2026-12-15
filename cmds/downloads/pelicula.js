import yts from "yt-search";
import { getVideoId, descargarVideoApis, prepararYtdlp, sanitizeFilename } from "#lib/play-fuentes";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import fs from "node:fs";
import path from "node:path";
import { resolveYtdlpBinary } from "#lib/fastFetch";
const execFileAsync = promisify(execFile);
function fmtDur(s){ if(!s) return "—"; s=Number(s); if(isNaN(s)) return "—"; const m=Math.floor(s/60), ss=String(s%60).padStart(2,"0"), h=Math.floor(m/60); return h?`${h}:${String(m%60).padStart(2,"0")}:${ss}`:`${m}:${ss}`; }
if(!globalThis.peliculaPendientes) globalThis.peliculaPendientes = new Map();

async function descargarYEnviar(sock, chatId, quoted, video){
  const url = `https://youtube.com/watch?v=${video.videoId}`;
  const titulo = video.title;
  const thumb = video.thumbnail || `https://i.ytimg.com/vi/${video.videoId}/hqdefault.jpg`;
  const texto = `「✪」 ${titulo}\n\n🎬 Película / Video largo\nⴵ Duración: ${fmtDur(video.duration?.seconds ?? video.duration)}\n✐ Canal: ${video.author?.name || "—"}\n🜸 Link: ${url}\n\n📥 Descargando película en 480p, puede tardar unos minutos...`;
  try{ await sock.sendMessage(chatId, { image: { url: thumb }, caption: texto }, { quoted }); }catch{ await sock.sendMessage(chatId, { text: texto }, { quoted }); }
  let buffer = null;
  try{ const r = await descargarVideoApis(url); buffer = r?.buffer; }catch(e){ console.log("[PELICULA] API fallo", e.message); }
  if(!buffer?.length){
    const bin = await resolveYtdlpBinary() || "yt-dlp";
    const tmpDir = path.join(process.cwd(), "tmp"); if(!fs.existsSync(tmpDir)) fs.mkdirSync(tmpDir, {recursive:true});
    process.env.TMPDIR = tmpDir;
    const nombreTmp = sanitizeFilename(titulo).slice(0,60)||"pelicula";
    const outPath = path.join(tmpDir, `${nombreTmp}-${video.videoId}.mp4`);
    const cookiesPath = path.join(process.cwd(), "cookies.txt");
    const cArgs = fs.existsSync(cookiesPath) ? ["--cookies", cookiesPath] : [];
    await execFileAsync(bin, ["--no-warnings", ...cArgs, "--extractor-args", "youtube:player_client=android,ios,web", "--no-playlist", "--paths", "temp:"+tmpDir, "-f", "18/best[height<=480][ext=mp4]/best[height<=480]/best", "-o", outPath, url], { timeout: 30*60*1000, maxBuffer: 1024*1024*1024 });
    const stat = fs.statSync(outPath);
    if(stat.size > 2*1024*1024*1024){ try{fs.unlinkSync(outPath);}catch{} throw new Error("Pesa más de 2GB."); }
    await sock.sendMessage(chatId, { document: fs.readFileSync(outPath), mimetype: "video/mp4", fileName: `${nombreTmp}.mp4`, caption: `🎬 ${titulo}` }, { quoted });
    try{ fs.unlinkSync(outPath); }catch{}
    return;
  }
  const nombre = sanitizeFilename(titulo).slice(0,60)||"pelicula";
  await sock.sendMessage(chatId, { document: buffer, mimetype: "video/mp4", fileName: `${nombre}.mp4`, caption: `🎬 ${titulo}` }, { quoted });
}

export default {
  name: "pelicula", aliases: ["pelis","movie","film","largo"], category: "downloads",
  description: "Busca películas y elegí cuál bajar 🎬", usage: ".pelicula <nombre o link>", cooldown: 10,
  async handler(sock, ctx){
    try{ await sock.sendMessage(ctx.chatId, { react: { text: "🎬", key: ctx.full.key } }); }catch{}
    let q = (ctx.arg||"").trim();
    if(!q) return "Uso: .pelicula <nombre>\nEjemplo: .pelicula backstreet rookie capítulo 4";
    // Si es link directo, bajar de una
    const vidDirecto = getVideoId(q);
    if(vidDirecto){
      await prepararYtdlp();
      const info = await yts({ videoId: vidDirecto }).catch(()=>null);
      if(info) return descargarYEnviar(sock, ctx.chatId, ctx.full, { videoId: vidDirecto, title: info.title, duration: info.duration, thumbnail: info.thumbnail, author: { name: info.author?.name } });
    }
    // Si es numero 1-8 y hay pendiente, bajar esa
    if(/^[1-8]$/.test(q)){
      const pendiente = globalThis.peliculaPendientes.get(ctx.chatId + ":" + ctx.sender);
      if(pendiente){
        const video = pendiente[q-1];
        globalThis.peliculaPendientes.delete(ctx.chatId + ":" + ctx.sender);
        if(video) return descargarYEnviar(sock, ctx.chatId, ctx.full, video);
      }
    }
    try{
      await prepararYtdlp();
      const res = await yts(q);
      const lista = (res.videos || []).slice(0, 8);
      if(!lista.length) return "❌ No encontré películas con ese nombre. Probá con el link directo.";
      globalThis.peliculaPendientes.set(ctx.chatId + ":" + ctx.sender, lista);
      // Mensaje estilo AKAME-MD + Poll para elegir
      const thumb = lista[0].thumbnail;
      const texto = `⬛ CINE\n\n✿ Búsqueda ›\n${q}\n✿ Opciones › 8\nElegí abajo cuál querés\n♡`;
      try{ await sock.sendMessage(ctx.chatId, { image: { url: thumb }, caption: texto }, { quoted: ctx.full }); }catch{ await sock.sendMessage(ctx.chatId, { text: texto }, { quoted: ctx.full }); }
      // Poll = el boton "Elegir película" de tu foto
      const opciones = lista.map((v,i)=> `${i+1}. ${v.title.slice(0,60)} • ${v.duration?.timestamp||""}`);
      await sock.sendMessage(ctx.chatId, {
        poll: { name: "🎬 Elegir película", values: opciones, selectableCount: 1 }
      }, { quoted: ctx.full });
      await sock.sendMessage(ctx.chatId, { text: `O si no te abre la encuesta, respondé con el número:\nEjemplo: .pelicula 2` }, { quoted: ctx.full });
      // Borrar pendiente en 2 min
      setTimeout(()=> globalThis.peliculaPendientes.delete(ctx.chatId + ":" + ctx.sender), 120000);
    }catch(e){ return "❌ Error película: " + String(e?.message||e).slice(0,300); }
  }
};
