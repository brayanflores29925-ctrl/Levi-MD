/** Levi-MD • SPDX-License-Identifier: AGPL-3.0-only */
import { downloadContentFromMessage } from '@whiskeysockets/baileys';

export default {
  command: ['ver', 'revelar'],
  category: 'tools',
  description: 'Revela foto/video de una sola vez respondiendo al mensaje.',
  groupOnly: false,

  async run({ msg, sock }) {
    const ctx = msg.message?.extendedTextMessage?.contextInfo;
    const quoted = ctx?.quotedMessage;
    if (!quoted) {
      return msg.reply('❌ Responde a una foto o video de *una sola vez* con `.ver` para revelarlo.');
    }

    let inner = quoted;
    if (inner.viewOnceMessage) inner = inner.viewOnceMessage.message;
    else if (inner.viewOnceMessageV2) inner = inner.viewOnceMessageV2.message;
    else if (inner.viewOnceMessageV2Extension) inner = inner.viewOnceMessageV2Extension.message;

    let type = null;
    let mediaMsg = null;
    if (inner.imageMessage) { type = 'image'; mediaMsg = inner.imageMessage; }
    else if (inner.videoMessage) { type = 'video'; mediaMsg = inner.videoMessage; }
    else {
      return msg.reply('❌ El mensaje respondido no es una imagen o video de una sola vez.');
    }

    try {
      const stream = await downloadContentFromMessage(mediaMsg, type);
      let buffer = Buffer.from([]);
      for await (const chunk of stream) buffer = Buffer.concat([buffer, chunk]);

      await sock.sendMessage(msg.chat, {
        [type]: buffer,
        caption: mediaMsg.caption || '📸 *Archivo revelado*',
      }, { quoted: msg });
    } catch (e) {
      console.error('[ver]', e);
      return msg.reply('❌ No pude descargar ese archivo. Puede que ya haya expirado.');
    }
  },
};
