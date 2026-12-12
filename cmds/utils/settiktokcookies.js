import fs from 'fs';
import path from 'path';

export default {
  command: ['settiktokcookies', 'guardarcookiestiktok', 'setcookietiktok', 'settiktokcookie'],
  category: 'utils',
  description: 'Guarda las cookies de TikTok respondiendo al archivo o con el archivo en el pie de foto.',
  run: async ({ msg, sock, args }) => {
    try {
      await msg.react('🍪');
      let mediaMsg = null;
      let source = 'ninguno';

      // 1. El archivo viene en ESTE mismo mensaje, con el comando en el pie de foto
      const own = msg.message?.documentMessage || msg.message?.documentWithCaptionMessage?.message?.documentMessage;
      if (own) { mediaMsg = { message: { documentMessage: own } }; source = 'propio'; }

      // 2. El archivo viene CITADO / RESPONDIDO
      const ctxInfo = msg.message?.extendedTextMessage?.contextInfo || msg.message?.imageMessage?.contextInfo || msg.message?.videoMessage?.contextInfo || msg.message?.documentMessage?.contextInfo || msg.message?.documentWithCaptionMessage?.message?.documentMessage?.contextInfo;
      const quoted = ctxInfo?.quotedMessage;
      if (!mediaMsg && quoted) {
        const qDoc = quoted.documentMessage || quoted.documentWithCaptionMessage?.message?.documentMessage;
        if (qDoc) {
          mediaMsg = { key: { remoteJid: msg.chat, id: ctxInfo.stanzaId, fromMe: false, participant: ctxInfo.participant }, message: { documentMessage: qDoc } };
          source = 'citado';
        }
      }

      // 3. Forma que usan algunos bots: msg.quoted
      if (!mediaMsg && msg.quoted) {
        try {
          const b = await msg.quoted.download();
          if (b?.length) {
            const dir = path.join(process.cwd(), 'cookies');
            if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
            fs.writeFileSync(path.join(dir, 'tiktok_cookies.txt'), b);
            await msg.react('✅');
            return msg.reply(`✅ *Cookies de TikTok guardadas*\n\nYa probá:\n*.buscartiktok Edit Clan Aburame*`);
          }
        } catch {}
      }

      if (!mediaMsg) {
        return msg.reply(`🍪 *Guardar cookies de TikTok*\n\nHacelo así, que es más fácil:\n1. Mandale al bot el archivo *www.tiktok.com_cookies.txt*\n2. En donde dice *Añadir un pie de foto* escribí:\n*.settiktokcookies*\n3. Mandalo\n\nO si ya lo mandaste, respondelo con *.settiktokcookies*`);
      }

      // Descargar el archivo
      let buf = null;
      try { buf = await sock.downloadMediaMessage(mediaMsg); } catch (e) { buf = null; }
      if (!buf?.length) return msg.reply(`❌ No pude descargar el archivo. Mandalo de nuevo como Documento y ponele en el pie de foto *.settiktokcookies*`);

      const text = buf.toString('utf-8');
      if (!text.includes('tiktok') && !text.includes('# Netscape') && !text.includes('cookie')) {
        return msg.reply(`❌ Ese archivo no parece de cookies. Tiene que ser el que descargaste que se llama *www.tiktok.com_cookies.txt*`);
      }
      const dir = path.join(process.cwd(), 'cookies');
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, 'tiktok_cookies.txt'), buf);
      await msg.react('✅');
      return msg.reply(`✅ *Cookies de TikTok guardadas*\n\nYa podés probar:\n*.buscartiktok Edit Clan Aburame*`);
    } catch (e) {
      await msg.react('❌');
      return msg.reply(`❌ No pude guardar: ${e.message || e}\n\nProbá mandando el archivo con el pie de foto *.settiktokcookies*`);
    }
  }
};
