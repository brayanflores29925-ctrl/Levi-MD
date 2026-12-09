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
      const url = vid ? 'https://youtu.be/' + vid : 'ytsearch1:' + q;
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
