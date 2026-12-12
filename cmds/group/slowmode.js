/** Levi-MD • SPDX-License-Identifier: AGPL-3.0-only */
import db from '../../src/services/ginko-db.js';

export default {
  command: ['slowmode', 'modolento'],
  category: 'group',
  description: 'Activa el modo lento: segundos mínimos entre mensajes.',
  usage: '.slowmode 5',
  groupOnly: true,
  isAdmin: true,
  async run({ msg, args, usedPrefix, command }) {
    const valor = Number(String(args[0] ?? '').replace(/[^\d]/g, ''));
    if (!Number.isInteger(valor) || valor < 0 || valor > 120) {
      const actual = Number(db.getChat(msg.chat)?.slowmode || 0);
      return msg.reply(`🐢 *Modo lento*\n> Estado actual: *${actual}s*\n> Para cambiarlo: \`${usedPrefix}${command} 5\` (0 para apagar).`);
    }
    db.setChat(msg.chat, 'slowmode', valor);
    return msg.reply(valor === 0 ? '🐢 Modo lento *desactivado*.' : `🐢 Modo lento activado: *${valor} segundos* entre mensajes.`);
  },
};
