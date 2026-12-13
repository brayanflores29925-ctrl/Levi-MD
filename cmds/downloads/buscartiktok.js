import { execFile } from 'child_process';
import fs from 'fs';
import path from 'path';
import { promisify } from 'util';
const execFileAsync = promisify(execFile);
const COOKIE_FILE = path.join(process.cwd(), 'cookies', 'tiktok_cookies.txt');

export default {
  command: ['buscartiktok'],
  category: 'downloads',
  description: 'Busca 2 videos en TikTok y los manda en album.',
  run: async ({ msg, sock, args, usedPrefix }) => {
    if (!args[0]) return msg.reply(`Escribí: *${usedPrefix}buscartiktok <busqueda>*`);
    const query = args.join(' ').trim();
    await msg.react('🔍');
    try {
      const ddgUrl = `https://lite.duckduckgo.com/lite/?q=${encodeURIComponent('site:tiktok.com ' + query)}`;
      const { stdout } = await execFileAsync('curl', ['-s', '-L', '-A', 'Mozilla/5.0', ddgUrl], { maxBuffer: 10 * 1024 * 1024 });
      // Solo 2 resultados
      const ids = [...new Set([...stdout.matchAll(/tiktok\.com\/@[^"' ]+\/video\/(\d+)/g)].map(m => m[1]))].slice(0, 2);
      if (!ids.length) return msg.reply(`❌ No encontré videos para *${query}*`);
      const medias = [];
      let links = '';
      for (const id of ids) {
        const url = `https://www.tiktok.com/@x/video/${id}`;
        links += `🔗 ${url}\n`;
        const tmp = path.join(process.cwd(), 'bin', '.tmp', `tt_${id}.mp4`);
        try { await execFileAsync('yt-dlp', ['--cookies', COOKIE_FILE, '-f', 'mp4', '-o', tmp, '--no-warnings', url], { maxBuffer: 10 * 1024 * 1024 }); } catch {}
        if (fs.existsSync(tmp) && fs.statSync(tmp).size > 1024) {
          medias.push({ video: fs.readFileSync(tmp) });
          try { fs.unlinkSync(tmp); } catch {}
        }
      }
      if (!medias.length) return msg.reply(`❌ No pude descargar los videos de *${query}*`);
      // Caption corto, solo lo que pediste
      const caption = `🎵 Título: ${query}\n✅ Descargado\n🎵 Plataforma: TikTok\n${links.trim()}`;
      // Mandar en álbum, los 2 juntos en un solo mensaje
      if (sock.sendAlbumMessage) {
        await sock.sendAlbumMessage(msg.chat, medias.map(m => ({ ...m, caption: '' })), { caption, quoted: msg });
      } else {
        // Si el bot no tiene album, mandar los 2 con el mismo caption en un solo envío
        for (let i = 0; i < medias.length; i++) {
          await sock.sendMessage(msg.chat, { video: medias[i].video, mimetype: 'video/mp4', caption: i === 0 ? caption : '' }, { quoted: i === 0 ? msg : undefined });
        }
      }
    } catch (e) { return msg.reply(`❌ Error: ${e.message || e}`); }
  }
};
