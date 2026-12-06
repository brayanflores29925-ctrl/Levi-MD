/**
 * Levi-MD - base Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
import db from '../../src/services/ginko-db.js';
import { generarAttp, VARIANTES, MAX_TEXTO } from '../../src/services/attp.js';
import { attachExifToWebp } from '../../src/lib/exif.js';
import { withLimit } from '#lib/limits';
import { state } from '#lib/theme';

export default {
  command: VARIANTES,
  category: 'stickers',
  description: 'Crear stickers de texto animados (attp, attp2, attp3).',
  run: async ({ msg, sock, args, usedPrefix, command }) => {
    return withLimit('media', 2, async () => {
      try {
        const texto = args.join(' ').trim() || msg.quoted?.text || '';
        if (!texto) {
          return msg.reply(
            `《✧》 Escribe el texto del sticker.\n> Ejemplo: *${usedPrefix}${command} Hola mundo*`,
          );
        }
        if (texto.length > MAX_TEXTO) {
          return msg.reply(`《✧》 El texto no puede superar ${MAX_TEXTO} caracteres.`);
        }
        await msg.react('🕒').catch(() => {});
        const { buffer } = await generarAttp(texto, { variante: command });
        const user = db.getUser(msg.sender) || {};
        const name = user.name || msg.sender.split('@')[0];
        const meta1 = user.metadatos ? String(user.metadatos).trim() : '';
        const meta2 = user.metadatos2 ? String(user.metadatos2).trim() : '';
        const packname = meta1 || global.stickerBrand || 'Levi-MD';
        const author = meta1 ? meta2 : `@${name}`;
        let final = buffer;
        try {
          final = await attachExifToWebp(buffer, { packname, author, categories: ['✨'] });
        } catch {
          final = buffer;
        }
        await sock.sendMessage(msg.chat, { sticker: final }, { quoted: msg });
        await msg.react('✔️').catch(() => {});
      } catch (e) {
        await msg.react('✖️').catch(() => {});
        await msg.reply(state('error', { detail: e.message }));
      }
      return undefined;
    });
  },
};
