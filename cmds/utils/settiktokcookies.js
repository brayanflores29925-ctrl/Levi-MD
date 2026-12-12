import fs from 'fs';
import path from 'path';

export default {
  command: ['settiktokcookies', 'guardarcookiestiktok', 'setcookietiktok', 'settiktokcookie'],
  category: 'utils',
  description: 'Guarda las cookies de TikTok respondiendo al archivo.',
  run: async ({ msg, sock, args }) => {
    // Tiene que responder al archivo de cookies
    const quoted = msg.quoted || msg?.message?.extendedTextMessage?.contextInfo?.quotedMessage;
    const quotedMsg = msg.quotedMsg || msg?.quoted;
    if (!quoted && !quotedMsg) {
      return msg.reply(`🍪 *Guardar cookies de TikTok*\n\n1. Mandale al bot el archivo *tiktok_cookies.txt*\n2. Respondé a ese archivo con:\n*.settiktokcookies*\n\nY listo, ya queda guardado para *.buscartiktok*`);
    }
    try {
      await msg.react('🍪');
      let buf = null;
      // Intentar descargar de varias formas segun como venga el mensaje citado
      try {
        if (quotedMsg?.download) buf = await quotedMsg.download();
        else if (msg.quoted?.download) buf = await msg.quoted.download();
        else if (sock.downloadMediaMessage) {
          // Armar el mensaje citado como lo espera Baileys
          const q = msg.message?.extendedTextMessage?.contextInfo;
          if (q?.quotedMessage) {
            const fake = { key: { remoteJid: msg.chat, id: q.stanzaId, fromMe: false }, message: q.quotedMessage };
            buf = await sock.downloadMediaMessage(fake);
          }
        }
      } catch (e) { buf = null; }
      if (!buf || !buf.length) {
        return msg.reply(`❌ No pude descargar el archivo. Mandalo de nuevo como *Documento* (no como foto) y respondelo con *.settiktokcookies*`);
      }
      const text = buf.toString('utf-8');
      if (!text.includes('tiktok.com') && !text.includes('# Netscape')) {
        return msg.reply(`❌ Ese archivo no parece ser de cookies de TikTok. Tiene que ser el .txt que exportaste de Chrome, igual que el de YouTube.`);
      }
      const dir = path.join(process.cwd(), 'cookies');
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      const dest = path.join(dir, 'tiktok_cookies.txt');
      fs.writeFileSync(dest, buf);
      await msg.react('✅');
      return msg.reply(`✅ *Cookies de TikTok guardadas*\n\nYa podés probar:\n*.buscartiktok Edit Clan Aburame*`);
    } catch (e) {
      await msg.react('❌');
      return msg.reply(`❌ No pude guardar las cookies: ${e.message || e}`);
    }
  }
};
