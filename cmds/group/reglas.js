/** Levi-MD • SPDX-License-Identifier: AGPL-3.0-only */
import db from '../../src/services/ginko-db.js';
export default {
  command: ['reglas', 'setreglas'], category: 'group', description: 'Muestra o configura las reglas del grupo.', groupOnly: true,
  async run({ msg, args, command, isAdmins, isOwner, usedPrefix }) {
    if (command === 'setreglas') {
      if (!isAdmins && !isOwner) return msg.reply('Solo los administradores pueden cambiar las reglas.');
      const text = args.join(' ').trim();
      if (!text) return msg.reply(`Uso: ${usedPrefix}setreglas <texto>`);
      db.setChat(msg.chat, 'reglas', text.slice(0, 4000));
      return msg.reply('🛡️ Reglas guardadas.');
    }
    const rules = db.getChat(msg.chat).reglas;
    return msg.reply(rules ? `🛡️ *REGLAS DEL GRUPO*\n\n${rules}` : `No hay reglas configuradas. Un administrador puede usar ${usedPrefix}setreglas <texto>.`);
  },
};
