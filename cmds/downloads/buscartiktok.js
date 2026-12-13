import fs from 'fs';
import { execSync } from 'child_process';

export default {
  command: ['buscartiktok', 'btt', 'buscartt'],
  category: 'downloads',
  description: 'Buscar videos de TikTok por tema.',
  run: async ({ msg, sock, args, usedPrefix, command }) => {
    if (!args.length) {
      return msg.reply(`《✧》 Por favor, ingresa un tema para buscar.\nEjemplo: *${usedPrefix}${command}* gatos`);
    }
    const text = args.join(' ').trim();
    await msg.react('🔍');
    try {
      const bingUrl = `https://www.bing.com/search?q=${encodeURIComponent('site:tiktok.com video ' + text)}&count=20`;
      const html = await fetch(bingUrl, { headers: { 'User-Agent': 'Mozilla/5.0' } }).then(r => r.text());
      let links = [...new Set([...html.matchAll(/tiktok\.com\/@[^"'\/\s]+\/video\/\d+/g)].map(v => 'https://www.' + v[0]))];
      links = links.slice(0, 3);
      if (!links.length) return msg.reply('《✧》 No encontré videos, probá con otra palabra.');
      if (!fs.existsSync('./tmp')) fs.mkdirSync('./tmp');
      for (let i = 0; i < links.length; i++) {
        const out = `./tmp/tt_${Date.now()}_${i}.mp4`;
        try {
          execSync(`yt-dlp --cookies cookies/tiktok_cookies.txt --no-playlist -f "bv*[height<=720]+ba/best[height<=720]/best" -o "${out}" "${links[i]}"`, { timeout: 60000, stdio: 'ignore' });
          if (fs.existsSync(out)) {
            await sock.sendMessage(msg.chat, { video: fs.readFileSync(out), caption: `🎵 ${text}` }, { quoted: msg });
            fs.unlinkSync(out);
          }
        } catch {}
      }
      await msg.react('✅');
    } catch (e) {
      return msg.reply('《✧》 Error: ' + e.message);
    }
  }
};
