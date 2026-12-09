import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs';
import path from 'node:path';
const execFileAsync = promisify(execFile);
const YTDLP = (()=>{ const c=[process.cwd()+'/bin/yt-dlp', '/home/container/bin/yt-dlp', 'bin/yt-dlp', 'yt-dlp']; for(const x of c){ try{ if(x!=='yt-dlp' && fs.existsSync(x)) return x; }catch{} } return 'yt-dlp'; })();
async function buscarVideoId(q) {
  const urls = [
    "https://pipedapi.kavin.rocks/search?q=" + encodeURIComponent(q),
    "https://pipedapi-libre.kavin.rocks/search?q=" + encodeURIComponent(q),
    "https://vid.puffyan.us/api/v1/search?q=" + encodeURIComponent(q) + "&type=video",
    "https://inv.nadeko.net/api/v1/search?q=" + encodeURIComponent(q) + "&type=video",
  ];
  for (const u of urls) {
    try {
      const r = await fetch(u, { signal: AbortSignal.timeout(8000), headers: { "User-Agent": "Mozilla/5.0" } });
      const j = await r.json();
      const items = j?.items || j;
      const v = Array.isArray(items) ? items.find(x => x.url?.includes("/watch?v=") || x.videoId) : null;
      if (v) { const m = v.url ? v.url.match(/v=([A-Za-z0-9_-]{11})/) : null; const id = v.videoId || (m && m[1]); if (id) return id; }
    } catch {}
  }

  // Fallback: DuckDuckGo HTML
  try {
    const r = await fetch("https://html.duckduckgo.com/html/?q=" + encodeURIComponent("site:youtube.com/watch " + q), { signal: AbortSignal.timeout(8000), headers: { "User-Agent": "Mozilla/5.0" } });
    const html = await r.text();
    const m = html.match(/v%3D([A-Za-z0-9_-]{11})/) || html.match(/watch%3Fv%3D([A-Za-z0-9_-]{11})/) || html.match(/\/watch\?v=([A-Za-z0-9_-]{11})/);
    if (m) return m[1];
  } catch {}
  // Fallback: HTML de YouTube directo
  try {
    const r = await fetch("https://www.youtube.com/results?search_query=" + encodeURIComponent(q), { signal: AbortSignal.timeout(8000), headers: { "User-Agent": "Mozilla/5.0" } });
    const html = await r.text();
    const m = html.match(/\/watch\?v=([A-Za-z0-9_-]{11})/);
    if (m) return m[1];
  } catch {}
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
      if (!vid) throw new Error('No se encontro video para: ' + q); const url = 'https://youtu.be/' + vid;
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
