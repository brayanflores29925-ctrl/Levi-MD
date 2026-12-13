let handler = async (m, { conn, text, usedPrefix, command }) => {
  if (!text) return m.reply(`✳️ Uso: ${usedPrefix}${command} gatos`);
  await m.reply(`🔍 Buscando TikToks de *${text}*...`);
  try {
    const bingUrl = `https://www.bing.com/search?q=${encodeURIComponent('site:tiktok.com video ' + text)}&count=20`;
    const html = await fetch(bingUrl, { headers: { 'User-Agent': 'Mozilla/5.0' } }).then(r => r.text());
    let links = [...new Set([...html.matchAll(/tiktok\.com\/@[^"'\/\s]+\/video\/\d+/g)].map(v => 'https://www.' + v[0]))];
    links = links.slice(0, 3);
    if (!links.length) return m.reply('❌ No encontré videos, probá con otra palabra.');
    const fs = require('fs');
    const { execSync } = require('child_process');
    if (!fs.existsSync('./tmp')) fs.mkdirSync('./tmp');
    for (let i = 0; i < links.length; i++) {
      const out = `./tmp/tt_${Date.now()}_${i}.mp4`;
      try {
        execSync(`yt-dlp --cookies cookies/tiktok_cookies.txt --no-playlist -f "bv*[height<=720]+ba/best[height<=720]/best" -o "${out}" "${links[i]}"`, { timeout: 60000, stdio: 'ignore' });
        if (fs.existsSync(out)) {
          await conn.sendMessage(m.chat, { video: fs.readFileSync(out), caption: `🎵 ${text}` }, { quoted: m });
          fs.unlinkSync(out);
        }
      } catch {}
    }
  } catch (e) {
    m.reply('❌ Error: ' + e.message);
  }
}
handler.command = ['buscartiktok', 'btt', 'buscartt'];
module.exports = handler;
