import { execFile } from 'child_process';
import fs from 'fs';
import path from 'path';
import { promisify } from 'util';
const execFileAsync = promisify(execFile);
const COOKIE_FILE = path.join(process.cwd(), 'cookies', 'tiktok_cookies.txt');
export default {
  command: ['buscartiktok'],
  category: 'search',
  description: 'Busca videos en TikTok por DuckDuckGo Lite.',
  run: async ({ msg, sock, args, usedPrefix }) => {
    if (!args[0]) return msg.reply(`Escribí: *${usedPrefix}buscartiktok <busqueda>*`);
    const query = args.join(' ').trim();
    await msg.react('🔍');
    try {
      // 1. Buscar en DuckDuckGo Lite, que es el unico que no bloquea
      const ddgUrl = `https://lite.duckduckgo.com/lite/?q=${encodeURIComponent('site:tiktok.com ' + query)}`;
      const { stdout } = await execFileAsync('curl', ['-s', '-L', '-A', 'Mozilla/5.0', ddgUrl], { maxBuffer: 10 * 1024 * 1024 });
      const ids = [...new Set([...stdout.matchAll(/tiktok\.com\/@[^"' ]+\/video\/(\d+)/g)].map(m => m[1]))].slice(0, 3);
      if (!ids.length) return msg.reply(`❌ No encontré videos para *${query}* en DuckDuckGo. Probá con otra búsqueda.`);
      // 2. Descargar cada uno con yt-dlp y tus cookies
      for (const id of ids) {
        const url = `https://www.tiktok.com/@x/video/${id}`;
        const tmp = path.join(process.cwd(), 'bin', '.tmp', `tt_${id}.mp4`);
        try { await execFileAsync('yt-dlp', ['--cookies', COOKIE_FILE, '-f', 'mp4', '-o', tmp, '--no-warnings', url], { maxBuffer: 10 * 1024 * 1024 }); } catch {}
        if (fs.existsSync(tmp) && fs.statSync(tmp).size > 1024) {
          const buf = fs.readFileSync(tmp);
          await sock.sendMessage(msg.chat, { video: buf, mimetype: 'video/mp4', caption: `🎵 TikTok\n🔍 ${query}\n🔗 ${url}` }, { quoted: msg });
          try { fs.unlinkSync(tmp); } catch {}
        } else {
          await msg.reply(`🎵 *${query}*\n🔗 ${url}`);
        }
      }
    } catch (e) { return msg.reply(`❌ Error: ${e.message || e}`); }
  }
};
