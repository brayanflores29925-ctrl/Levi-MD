import fs from 'fs';
import path from 'path';
import { downloadContentFromMessage } from '@whiskeysockets/baileys';

async function downloadBuffer(docMsg) {
  // Intento 1: downloadContentFromMessage (el que usa Baileys)
  try {
    const stream = await downloadContentFromMessage(docMsg, 'document');
    const chunks = [];
    for await (const c of stream) chunks.push(c);
    const b = Buffer.concat(chunks);
    if (b?.length) return b;
  } catch {}
  return null;
}

export default {
  command: ['settiktokcookies', 'guardarcookiestiktok', 'setcookietiktok'],
  category: 'utils',
  description: 'Guarda cookies de TikTok.',
  run: async (ctx) => {
    const { msg, sock, m } = ctx;
    const reply = m?.reply || msg?.reply || ctx.reply;
    try {
      if (m?.react) await m.react('🍪');
      else if (msg?.react) await msg.react('🍪');

      let docMsg = null;

      // CASO 1: El archivo viene en este mismo mensaje con el comando en el pie de foto
      // m.msg puede tener documentMessage directo
      const selfMsg = m?.message || msg?.message || ctx.message;
      const selfDoc = selfMsg?.documentMessage || selfMsg?.documentWithCaptionMessage?.message?.documentMessage;
      if (selfDoc) docMsg = selfDoc;

      // CASO 2: Viene citado / respondido
      if (!docMsg) {
        const q = m?.quoted || msg?.quoted || ctx.quoted;
        // Si el bot ya tiene .download en el citado, usarlo primero (es lo mas seguro en Levi-MD)
        if (q?.download) {
          try {
            const b = await q.download();
            if (b?.length) {
              const dir = path.join(process.cwd(), 'cookies');
              if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
              fs.writeFileSync(path.join(dir, 'tiktok_cookies.txt'), b);
              if (m?.react) await m.react('✅');
              return reply(`✅ *Cookies de TikTok guardadas*\n\nYa probá:\n*.buscartiktok Edit Clan Aburame*`);
            }
          } catch {}
        }
        // Si no, buscar el quotedMessage crudo
        const ctxInfo = selfMsg?.extendedTextMessage?.contextInfo || selfMsg?.documentMessage?.contextInfo || selfMsg?.documentWithCaptionMessage?.message?.documentMessage?.contextInfo || m?.message?.extendedTextMessage?.contextInfo;
        const quotedMsg = ctxInfo?.quotedMessage;
        const qDoc = quotedMsg?.documentMessage || quotedMsg?.documentWithCaptionMessage?.message?.documentMessage;
        if (qDoc) docMsg = qDoc;
        // Otro formato: m.quoted.message
        if (!docMsg && q?.message?.documentMessage) docMsg = q.message.documentMessage;
        if (!docMsg && q?.msg?.documentMessage) docMsg = q.msg.documentMessage;
      }

      if (!docMsg) {
        return reply(`🍪 *Guardá así, es más fácil:*\n\n1. Mandá el archivo *www.tiktok.com_cookies.txt*\n2. En el pie de foto escribí *.settiktokcookies*\n3. Mandalo\n\nSi lo mandaste solo y le respondiste, también tiene que funcionar, pero probá con pie de foto.`);
      }

      // Descargar con Baileys
      let buf = await downloadBuffer(docMsg);

      // Intento extra: sock.downloadMediaMessage con el mensaje completo
      if (!buf?.length && sock?.downloadMediaMessage) {
        try { buf = await sock.downloadMediaMessage(m || msg); } catch {}
      }
      if (!buf?.length) {
        return reply(`❌ Todavía no lo pude descargar desde WhatsApp.\n\n*Hacelo así mientras tanto, igual que YouTube:*\n1. Entrá al panel / archivos del bot\n2. Entrá a la carpeta *cookies/*\n3. Subí ahí el archivo *www.tiktok.com_cookies.txt* y renombralo a *tiktok_cookies.txt*\n4. Probá *.buscartiktok Edit Clan Aburame*\n\nSi me pasás captura de cómo tenés guardado el de YouTube, te digo exactamente en qué carpeta ponerlo.`);
      }

      const text = buf.toString('utf-8');
      const dir = path.join(process.cwd(), 'cookies');
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, 'tiktok_cookies.txt'), buf);
      if (m?.react) await m.react('✅');
      return reply(`✅ *Cookies de TikTok guardadas* (${buf.length} bytes)\n\nYa probá:\n*.buscartiktok Edit Clan Aburame*`);
    } catch (e) {
      return reply(`❌ Error: ${e.message || e}`);
    }
  }
};
