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
  name: "spotify", aliases: ["sp", "spot", "spotifydl", "spotplay", "spdl"],
  category: "downloads", description: "Busca y descarga canciones en MP3 🎵", usage: ".sp <canción>",
  cooldown: 8,
  async handler(sock, ctx) {
    if (!ctx.arg) return "Uso: `.sp Shakira`\nEj: `.sp Shakira Waka Waka`";
    let q = ctx.arg.trim().replace(/^(play2|sp|spotify|spot)\s+/i, '').trim();
    const dir = path.join(process.cwd(), 'bin', '.tmp');
    fs.mkdirSync(dir, { recursive: true });
    const base = path.join(dir, 'sp-' + Date.now());
    try {
      await sock.sendMessage(ctx.chatId, { text: `⏳ *Procesando pista...*\n_${q}_` }, { quoted: ctx.full });
      const vid = await buscarVideoId(q);
      if (!vid) throw new Error('No se encontro video para: ' + q); const url = 'https://youtu.be/' + vid;
      await execFileAsync(YTDLP, ['--extractor-args', 'youtube:player_client=tv_embedded', '--extractor-args', 'youtube:player_skip=webpage,configs', '-x', '--audio-format', 'mp3', '--no-playlist', '--no-warnings', '-o', base + '.%(ext)s', url], { timeout: 120000, env: { ...process.env, TMPDIR: dir, TMP: dir, TEMP: dir } });
      const files = fs.readdirSync(dir).filter(f => f.startsWith(path.basename(base)) && /\.mp3$/i.test(f));
      if (!files.length) throw new Error("no se descargó");
      const file = path.join(dir, files[0]);
      const buf = fs.readFileSync(file);
      try { fs.rmSync(file, { force: true }); } catch {}
      await sock.sendMessage(ctx.chatId, { audio: buf, mimetype: 'audio/mpeg', fileName: q.slice(0,60) + '.mp3', ptt: false }, { quoted: ctx.full });
    } catch(e) { return "❌ Error .sp: " + (e?.message || e).slice(0,300); }
  }
};
