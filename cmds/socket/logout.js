/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
import { esOwner } from "#lib/owner-check";
import { botJid } from "#serialize";
import db from '../../src/services/ginko-db.js';
import { state } from '#lib/theme';

export default {
  command: ['logout'],
  category: 'socket',
  description: 'Cerrar sesión del bot.',
  run: async ({ msg, sock, usedPrefix }) => {
    const idBot = botJid(sock);
    const config = db.getSettings(idBot) || {};
    if (!esOwner({ msg, sock, config })) {
      return sock.reply(msg.chat, global.mess.socket, msg);
    }

    if (!sock.sessionFolder || !sock.closeAuthDB) {
      return msg.reply('《✧》 Este comando solo puede usarse desde una instancia de Sub-Bot.');
    }

    try {
      await msg.reply('《✧》 Cerrando sesión del Socket...');
      await sock.logout();
    } catch (e) {
      await msg.reply(state('error', { detail: e.message }));
    }
  },
};
