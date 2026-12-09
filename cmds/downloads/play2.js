import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs';
import path from 'node:path';
const execFileAsync = promisify(execFile);
const YTDLP = (()=>{ const c=[process.cwd()+'/bin/yt-dlp', '/home/container/bin/yt-dlp', 'bin/yt-dlp', 'yt-dlp']; for(const x of c){ try{ if(x!=='yt-dlp' && fs.existsSync(x)) return x; }catch{} } return 'yt-dlp'; })();
async function buscarVideoId(q) {
  const instancias = ["https://vid.puffyan.us", "https://inv.nadeko.net", "https://yewtu.be", "https://invidious.privacyredirect.com"];
  for (const base of instancias) {
    try {
      const r = await fetch(base + "/api/v1/search?q=" + encodeURIComponent(q) + "&type=video", { signal: AbortSignal.timeout(8000) });
      const j = await r.json();
      const v = Array.isArray(j) ? j.find(x => x.videoId) : null;
      if (v?.videoId) return v.videoId;
    } catch {}
  }
  return null;
}
export default {
  name: "play2", aliases: ["mp4", "playvideo", "ytvideo", "ytmp4", "video"],
  category: "downloads", description: "Busca y descarga videos de YouTube en MP4 📹", usage: ".play2 <canción>",
  cooldown: 15,
  async handler(sock, ctx) {
    if (!ctx.arg) return "Uso: .play2 <nombre>";
    let q = ctx.arg.trim().replace(/^(play2|sp|spotify|spot)\s+/i, '').trim();
    const dir = path.join(process.cwd(), 'bin', '.tmp');
    fs.mkdirSync(dir, { recursive: true });
    const base = path.join(dir, 'play2-' + Date.now());
    try {
      await sock.sendMessage(ctx.chatId, { text: `⏳ *Buscando y descargando video...*\n_${q}_` }, { quoted: ctx.full });
      // yt-dlp busca y descarga directo, sin APIs
      const vid = await buscarVideoId(q);
      const url = vid ? 'https://youtu.be/' + vid : 'ytsearch1:' + q;
      await execFileAsync(YTDLP, ['--extractor-args', 'youtube:player_client=tv_embedded', '--extractor-args', 'youtube:player_skip=webpage,configs', '-f', 'best[ext=mp4][height<=720]/best[ext=mp4]/best', '--no-playlist', '--no-warnings', '-o', base + '.%(ext)s', url], { timeout: 120000, env: { ...process.env, TMPDIR: dir, TMP: dir, TEMP: dir } });
      const files = fs.readdirSync(dir).filter(f => f.startsWith(path.basename(base)) && /\.(mp4|mkv|webm)$/i.test(f));
      if (!files.length) throw new Error("no se descargó");
      const file = path.join(dir, files[0]);
      const buf = fs.readFileSync(file);
      try { fs.rmSync(file, { force: true }); } catch {}
      if (buf.length > 100*1024*1024) return "❌ Video muy grande (>100MB)";
      await sock.sendMessage(ctx.chatId, { video: buf, mimetype: 'video/mp4', fileName: q.slice(0,60) + '.mp4', caption: `🎬 *${q}*` }, { quoted: ctx.full });
    } catch(e) { return "❌ Error al descargar video: " + (e?.message || e).slice(0,300); }
  }
};
