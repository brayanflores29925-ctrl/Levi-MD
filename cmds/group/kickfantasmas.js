/** Levi-MD • SPDX-License-Identifier: AGPL-3.0-only */
import db from '../../src/services/ginko-db.js';
import { mismaPersona } from '#lib/lid';
import { botJid } from '#serialize';
import { numerosDeCreadores } from '../../src/lib/creadores.js';
export default {
  command: ['kickfantasmas'], category: 'group', description: 'Revisa y expulsa miembros sin actividad registrada.', groupOnly: true, isAdmin: true, botAdmin: true,
  async run({ msg, sock, args, usedPrefix }) {
    const meta = await sock.groupMetadata(msg.chat);
    const users = db.getChatUsers(msg.chat);
    const bot = botJid(sock);
    const owners = [...numerosDeCreadores(), ...(Array.isArray(global.owner) ? global.owner : [global.owner])].filter(Boolean).map(x => String(x).replace(/\D/g, '') + '@s.whatsapp.net');
    const inactive = meta.participants.filter(p => {
      if (p.admin || [bot, meta.owner, meta.ownerPn, ...owners].filter(Boolean).some(id => mismaPersona(p.id, id))) return false;
      const user = users.find(u => [p.id, p.lid, p.phoneNumber].some(id => id && mismaPersona(u.user_id, id)));
      // Solo registros existentes y con estadísticas válidas: nunca asumir que desconocido significa inactivo.
      if (!user || !user.stats || typeof user.stats !== 'object' || !Object.keys(user.stats).length) return false;
      return Object.values(user.stats).every(day => Number(day?.msgs || 0) === 0);
    });
    if (!inactive.length) return msg.reply('No hay miembros con actividad registrada en cero. Los miembros sin historial se excluyen.');
    if (args[0] !== 'confirmar') return msg.reply(`🛡️ ${inactive.length} posibles inactivos con historial registrado. El historial es limitado (hasta 35 días) y puede ser incompleto. Para expulsarlos usa ${usedPrefix}kickfantasmas confirmar. Se excluyen admins, owners y miembros sin historial.`);
    let ok = 0;
    for (const p of inactive) {
      try { const result = await sock.groupParticipantsUpdate(msg.chat, [p.id], 'remove'); if (!Array.isArray(result) || result.every(x => !x.status || String(x.status) === '200')) ok++; } catch {}
    }
    return msg.reply(`🛡️ Expulsados: ${ok} de ${inactive.length}.`);
  },
};
