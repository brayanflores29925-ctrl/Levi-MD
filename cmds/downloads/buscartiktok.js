import { execFile } from 'child_process';
import fs from 'fs';
import path from 'path';
import { promisify } from 'util';
const execFileAsync = promisify(execFile);
const COOKIE_FILE = path.join(process.cwd(), 'cookies', 'tiktok_cookies.txt');

async function buscarIds(query, cantidad=3){
  // 1. yt-dlp search, el más confiable, no depende de DuckDuckGo
  try{
    const { stdout } = await execFileAsync('yt-dlp', ['--get-id', '--no-playlist', `tiktoksearch${cantidad}:${query}`], { maxBuffer: 10*1024*1024, timeout: 30000 });
    const ids = stdout.trim().split('\n').filter(Boolean);
    if(ids.length) return ids.slice(0, cantidad);
  }catch{}
  // 2. Fallback DuckDuckGo
  try{
    const ddgUrl = `https://lite.duckduckgo.com/lite/?q=${encodeURIComponent('site:tiktok.com ' + query)}`;
    const { stdout } = await execFileAsync('curl', ['-s','-L','-A','Mozilla/5.0', ddgUrl], { maxBuffer: 10*1024*1024 });
    const ids = [...new Set([...stdout.matchAll(/tiktok\.com\/@[^"' ]+\/video\/(\d+)/g)].map(m=>m[1]))].slice(0, cantidad);
    if(ids.length) return ids;
  }catch{}
  // 3. Fallback Bing
  try{
    const bingUrl = `https://www.bing.com/search?q=${encodeURIComponent('site:tiktok.com/video ' + query)}`;
    const { stdout } = await execFileAsync('curl', ['-s','-L','-A','Mozilla/5.0', bingUrl], { maxBuffer: 10*1024*1024 });
    const ids = [...new Set([...stdout.matchAll(/video\/(\d+)/g)].map(m=>m[1]))].slice(0, cantidad);
    if(ids.length) return ids;
  }catch{}
  return [];
}

export default {
  command: ['buscartiktok'],
  category: 'downloads',
  description: 'Busca 3 videos en TikTok y los manda en album.',
  run: async ({ msg, sock, args, usedPrefix }) => {
    if (!args[0]) return msg.reply(`Escribí: *${usedPrefix}buscartiktok <busqueda>*`);
    const query = args.join(' ').trim();
    await msg.react('🔍');
    try {
      const ids = await buscarIds(query, 3);
      if (!ids.length) return msg.reply(`❌ No encontré videos para *${query}* - intentá de nuevo en 1 min, TikTok está bloqueando la búsqueda.`);
      const medias = [];
      let links = '';
      const tmpDir = path.join(process.cwd(), 'bin', '.tmp');
      if(!fs.existsSync(tmpDir)) fs.mkdirSync(tmpDir, {recursive:true});
      const hasCookies = fs.existsSync(COOKIE_FILE);
      for (const id of ids) {
        const url = `https://www.tiktok.com/@x/video/${id}`;
        links += `🔗 ${url}\n`;
        const tmp = path.join(tmpDir, `tt_${id}.mp4`);
        try { if(fs.existsSync(tmp)) fs.unlinkSync(tmp); } catch {}
        // Intenta con cookies, si falla sin cookies
        const baseArgs = ['-f', 'mp4', '-o', tmp, '--no-warnings', '--no-playlist', url];
        try {
          if(hasCookies) await execFileAsync('yt-dlp', ['--cookies', COOKIE_FILE, ...baseArgs], { maxBuffer: 20*1024*1024, timeout: 60000 });
          else await execFileAsync('yt-dlp', baseArgs, { maxBuffer: 20*1024*1024, timeout: 60000 });
        } catch {
          try { await execFileAsync('yt-dlp', baseArgs, { maxBuffer: 20*1024*1024, timeout: 60000 }); } catch {}
        }
        if (fs.existsSync(tmp) && fs.statSync(tmp).size > 1024) {
          medias.push({ video: fs.readFileSync(tmp) });
          try { fs.unlinkSync(tmp); } catch {}
        }
        if(medias.length>=3) break;
      }
      if (!medias.length) return msg.reply(`❌ Encontré los videos pero no pude descargarlos.\nLas cookies de TikTok están vencidas.\nActualizalas con: *${usedPrefix}settiktokcookies*`);
      const caption = `🎵 Título: ${query}\n✅ Descargado (${medias.length}/3)\n🎵 Plataforma: TikTok\n${links.trim()}`;
      if (sock.sendAlbumMessage) {
        await sock.sendAlbumMessage(msg.chat, medias.map(m => ({ ...m, caption: '' })), { caption, quoted: msg });
      } else {
        for (let i = 0; i < medias.length; i++) {
          await sock.sendMessage(msg.chat, { video: medias[i].video, mimetype: 'video/mp4', caption: i === 0 ? caption : '' }, { quoted: i === 0 ? msg : undefined });
        }
      }
    } catch (e) { return msg.reply(`❌ Error: ${e.message || e}`); }
  }
};
