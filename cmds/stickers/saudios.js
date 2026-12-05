import { downloadContentFromMessage } from '@whiskeysockets/baileys';
import { exec } from 'child_process';
import fs from 'fs';
import path from 'path';

async function getQuoted(msg) {
  return msg?.quoted || msg?.message?.extendedTextMessage?.contextInfo?.quotedMessage || null;
}

export default {
  command: ['saudios'],
  category: 'stickers',
  description: 'Sticker con sonido, responde a un video o audio.',
  run: async ({ msg, sock }) => {
    try {
      const quoted = await getQuoted(msg);
      const qMsg = quoted?.videoMessage || quoted?.audioMessage || quoted?.documentMessage;
      if (!qMsg) return await sock.reply(msg.chat, `❌ Respondé a un video o audio con *.s2*\n\nEjemplo: mantené presionado el video > Responder > escribí *.s2*`, msg);

      const type = quoted.videoMessage ? 'video' : 'audio';
      const stream = await downloadContentFromMessage(qMsg, type);
      let buffer = Buffer.concat([]);
      for await (const chunk of stream) buffer = Buffer.concat([buffer, chunk]);

      const tmpIn = `/tmp/s2-${Date.now()}.${type === 'video' ? 'mp4' : 'ogg'}`;
      const tmpOut = `/tmp/s2-${Date.now()}.webp`;
      fs.writeFileSync(tmpIn, buffer);

      // Video sticker con sonido: WhatsApp lo manda como sticker animado
      await new Promise((res, rej) => exec(`ffmpeg -y -i "${tmpIn}" -vf "scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2" -loop 0 -an -vcodec libwebp -lossless 0 -q:v 50 -preset picture -t 10 "${tmpOut}"`, (e) => e ? rej(e) : res()));

      const sticker = fs.readFileSync(tmpOut);
      await sock.sendMessage(msg.chat, { sticker }, { quoted: msg });
      fs.unlinkSync(tmpIn); fs.unlinkSync(tmpOut);
    } catch (e) { await sock.reply(msg.chat, `❌ Error: ${e.message}`, msg); }
  }
};
