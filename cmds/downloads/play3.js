import fetch from 'node-fetch';
import { state } from '#lib/theme';
const API = 'https://gus-api-sioo.onrender.com/v1/play';
export default {
  command: ['play3'],
  category: 'downloads',
  description: 'Descargar audio de YouTube con Gus API.',
  run: async ({ msg, sock, args, usedPrefix }) => {
    const q = args.join(' ').trim();
    if (!q) return msg.reply('Uso: ' + usedPrefix + 'play3 nombre de la cancion');
    try {
      await msg.react('⏳');
      const res = await fetch(API + '?q=' + encodeURIComponent(q));
      const json = await res.json();
      const r = json && json.result;
      if (!json.status || !r || !r.url) return msg.reply('No se encontro la cancion.');
      const caption = '*PLAY3*\n\n*Título:* ' + (r.title || q) + '\n*Autor:* ' + (r.author || '-') + '\n*Duración:* ' + (r.duration || '-') + '\n*Calidad:* ' + (r.quality || '-') + '\n*Enlace:* ' + (r.source || '');
      if (r.thumbnail) await sock.sendMessage(msg.chat, { image: { url: r.thumbnail }, caption }, { quoted: msg });
      await sock.sendMessage(msg.chat, { audio: { url: r.url }, mimetype: r.mimetype || 'audio/mpeg', fileName: (r.title || 'audio').slice(0, 60) + '.mp3' }, { quoted: msg });
      await msg.react('✅');
    } catch (e) {
      await msg.reply(state('error', { detail: e.message }));
    }
  }
};
