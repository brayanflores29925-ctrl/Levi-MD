import fetch from 'node-fetch';
import fs from 'fs';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { state } from '#lib/theme';
const execFileAsync = promisify(execFile);
const BASE = 'https://gus-api-sioo.onrender.com/v1';
function buscarUrls(obj, out = []) {
  if (!obj) return out;
  if (typeof obj === 'string') { if (obj.startsWith('http')) out.push(obj); return out; }
  if (Array.isArray(obj)) { obj.forEach(x => buscarUrls(x, out)); return out; }
  if (typeof obj === 'object') {
    for (const k of ['url','download','video','hd','sd','mp4','media','result','data']) if (obj[k]) buscarUrls(obj[k], out);
    Object.values(obj).forEach(x => buscarUrls(x, out));
  }
  return [...new Set(out)];
}
async function convertir(url) {
  const original = Buffer.from(await (await fetch(url)).arrayBuffer());
  const id = Date.now() + '-' + Math.random().toString(36).slice(2);
  const inp = './tmp/play3-in-' + id + '.mp4';
  const out = './tmp/play3-out-' + id + '.mp4';
  try {
    fs.writeFileSync(inp, original);
    await execFileAsync('ffmpeg', ['-y','-i',inp,'-vf',"scale='min(720,iw)':-2",'-c:v','libx264','-pix_fmt','yuv420p','-preset','veryfast','-crf','23','-c:a','aac','-movflags','+faststart',out], { timeout: 120000 });
    return fs.readFileSync(out);
  } catch { return original; }
  finally { try { fs.unlinkSync(inp); } catch {} try { fs.unlinkSync(out); } catch {} }
}
export default {
  command: ['play3'],
  category: 'downloads',
  description: 'YouTube, Facebook, Instagram y TikTok con Gus API.',
  run: async ({ msg, sock, args, usedPrefix }) => {
    const q = args.join(' ').trim();
    if (!q) return msg.reply('Uso: ' + usedPrefix + 'play3 cancion o link de FB/IG/TikTok/YT');
    try {
      await msg.react('⏳');
      let endpoint, esVideo = true, red = 'Video';
      if (/facebook\.com|fb\.watch/i.test(q)) { endpoint = BASE + '/facebook?url=' + encodeURIComponent(q); red = 'Facebook'; }
      else if (/instagram\.com/i.test(q)) { endpoint = BASE + '/instagram?url=' + encodeURIComponent(q); red = 'Instagram'; }
      else if (/tiktok\.com/i.test(q)) { endpoint = BASE + '/tiktok?url=' + encodeURIComponent(q); red = 'TikTok'; }
      else { endpoint = BASE + '/play?q=' + encodeURIComponent(q); esVideo = false; red = 'YouTube'; }
      const json = await (await fetch(endpoint)).json();
      const r = json && json.result;
      if (!json.status || !r) return msg.reply('No se pudo descargar de ' + red + ': ' + (json.error || 'sin resultado'));
      const urls = buscarUrls(r).filter(u => !/\.jpg|\.png|thumbnail/i.test(u));
      const url = (r.url && r.url.startsWith('http')) ? r.url : urls.find(u => u.includes('.mp4')) || urls[0];
      if (!url) return msg.reply('La API no devolvio enlace de descarga.');
      const titulo = r.title || r.caption || red;
      const caption = '*' + red.toUpperCase() + '*\n\n*Título:* ' + String(titulo).slice(0, 200) + (r.author ? '\n*Autor:* ' + r.author : '') + (r.duration ? '\n*Duración:* ' + r.duration : '');
      if (!esVideo) {
        if (r.thumbnail) await sock.sendMessage(msg.chat, { image: { url: r.thumbnail }, caption }, { quoted: msg });
        await sock.sendMessage(msg.chat, { audio: { url }, mimetype: r.mimetype || 'audio/mpeg', fileName: String(titulo).slice(0, 60) + '.mp3' }, { quoted: msg });
      } else {
        const buffer = await convertir(url);
        await sock.sendMessage(msg.chat, { video: buffer, caption, mimetype: 'video/mp4', fileName: 'video.mp4' }, { quoted: msg });
      }
      await msg.react('✅');
    } catch (e) {
      await msg.reply(state('error', { detail: e.message }));
    }
  }
};
