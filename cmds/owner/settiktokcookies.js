/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
import fs from 'fs';
import path from 'path';

export default {
  command: ['settiktokcookies'],
  category: 'owner',
  description: 'Guarda cookies de TikTok.',
  run: async ({ msg, sock }) => {
    try {
      await msg.reply('🍪 Te vi, ya estoy intentando guardar las cookies...');
      const quoted = msg.quoted || msg?.message?.extendedTextMessage?.contextInfo?.quotedMessage;
      if (!msg.quoted && !quoted) {
        return msg.reply('🍪 Mandame el archivo con el pie de foto .settiktokcookies, o respondelo con .settiktokcookies');
      }
      let buf = null;
      try { if (msg.quoted?.download) buf = await msg.quoted.download(); } catch {}
      if (!buf) {
        try { if (sock?.downloadMediaMessage) buf = await sock.downloadMediaMessage(msg); } catch {}
      }
      if (!buf) return msg.reply('❌ No pude descargar el archivo desde WhatsApp, subilo directo en la carpeta cookies/ como tiktok_cookies.txt');
      const dir = path.join(process.cwd(), 'cookies');
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, 'tiktok_cookies.txt'), buf);
      return msg.reply('✅ Cookies guardadas! Probá .buscartiktok Edit Clan Aburame');
    } catch (e) {
      return msg.reply('❌ Error: ' + (e.message || e));
    }
  }
};
