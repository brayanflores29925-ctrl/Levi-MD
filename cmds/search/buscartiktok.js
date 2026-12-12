import { execFile } from 'child_process';
import fs from 'fs';
import path from 'path';
import { promisify } from 'util';
const execFileAsync = promisify(execFile);
const COOKIE_FILE = path.join(process.cwd(), 'cookies', 'tiktok_cookies.txt');
export default {
  command: ['buscartiktok'],
  category: 'search',
  description: 'Busca videos en TikTok usando cookies.',
  run: async ({ msg, sock, args, usedPrefix }) => {
    if (!args[0]) return msg.reply(`Escribí: *${usedPrefix}buscartiktok <busqueda>*`);
    if (!fs.existsSync(COOKIE_FILE)) return msg.reply('❌ No hay cookies/tiktok_cookies.txt');
    const size = fs.statSync(COOKIE_FILE).size;
    if (size < 500) return msg.reply(`❌ Las cookies están mal, pesan ${size} bytes.`);
    const query = args.join(' ').trim();
    await msg.react('🔍');
    try {
      const urlSearch = `https://www.tiktok.com/search?q=${encodeURIComponent(query)}`;
      const { stdout } = await execFileAsync('curl', ['-s', '-L', '-A', 'Mozilla/5.0 (Linux; Android 10)', '-b', COOKIE_FILE, urlSearch], { maxBuffer: 10 * 1024 * 1024 });
      const ids = [...new Set([...stdout.matchAll(/\/video\/(\d+)/g)].map(m => m[1]))].slice(0, 3);
      if (!ids.length) return msg.reply(`❌ No encontré videos para *${query}*. Exportá las cookies de nuevo.`);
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
