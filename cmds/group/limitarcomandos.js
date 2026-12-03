/** Levi-MD • SPDX-License-Identifier: AGPL-3.0-only */
import db from '../../src/services/ginko-db.js';
import { limpiarLimiteGrupo } from '../../src/commands/limite-grupo.js';
export default {
  command: ['limitarcomandos'], category: 'group', description: 'Limita los comandos por usuario y período.', groupOnly: true, isAdmin: true,
  async run({ msg, args, usedPrefix }) {
    const chat = db.getChat(msg.chat);
    if (!args.length) {
      const estado = chat.commandLimit > 0 ? `${chat.commandLimit} comandos cada ${chat.commandLimitMinutes} minuto(s)` : 'desactivado';
      return msg.reply(`🛡️ *Límite por usuario:* ${estado}\n\nUso: ${usedPrefix}limitarcomandos 10 60\nDesactivar: ${usedPrefix}limitarcomandos 0\nLos administradores y owners están exentos.`);
    }
    if (args.length === 1 && ['0', 'off'].includes(args[0].toLowerCase())) {
      db.setChat(msg.chat, 'commandLimit', 0);
      limpiarLimiteGrupo(msg.chat);
      return msg.reply('🛡️ Límite de comandos desactivado.');
    }
    if (args.length !== 2 || !/^\d+$/.test(args[0]) || !/^\d+$/.test(args[1])) return msg.reply(`Uso: ${usedPrefix}limitarcomandos <cantidad> <minutos> (ejemplo: 10 60), o 0 para desactivar.`);
    const max = Number(args[0]), minutos = Number(args[1]);
    if (max < 1 || max > 1000 || minutos < 1 || minutos > 1440) return msg.reply('La cantidad debe ser de 1 a 1000 y el período de 1 a 1440 minutos.');
    db.setChat(msg.chat, 'commandLimitMinutes', minutos);
    db.setChat(msg.chat, 'commandLimit', max);
    limpiarLimiteGrupo(msg.chat);
    return msg.reply(`🛡️ Límite activado: ${max} comandos por usuario cada ${minutos} minuto(s). Administradores y owners exentos.`);
  },
};
