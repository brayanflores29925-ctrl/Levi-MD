/** Levi-MD • SPDX-License-Identifier: AGPL-3.0-only */
import db from '../../src/services/ginko-db.js';
import moment from 'moment-timezone';
import { botJid } from '#serialize';
import { mismaPersona } from '#lib/lid';

export async function procesarHorarios(sock) {
  for (const chat of db.getChat()) {
    if (chat.primaryBot && !mismaPersona(chat.primaryBot, botJid(sock))) continue;
    let events; try { events = JSON.parse(chat.groupSchedule || '[]'); } catch { continue; }
    if (!Array.isArray(events)) continue;
    for (const e of events.filter(x => x.at <= Date.now()).sort((a, b) => a.at - b.at)) {
      try {
        await sock.groupSettingUpdate(chat.id, e.action === 'cerrar' ? 'announcement' : 'not_announcement');
        events = events.filter(x => x !== e);
        db.setChat(chat.id, 'groupSchedule', events);
        await sock.sendMessage(chat.id, { text: `🛡️ Grupo ${e.action === 'cerrar' ? 'cerrado' : 'abierto'} según horario.` });
      } catch { /* Se volverá a intentar en el siguiente ciclo. */ }
    }
  }
}
export function iniciarHorarios(sock) {
  if (sock._leviGroupSchedule) return;
  const timer = setInterval(() => procesarHorarios(sock).catch(() => {}), 30000);
  timer.unref?.();
  sock._leviGroupSchedule = timer;
  procesarHorarios(sock).catch(() => {});
}
function parseHora(value) {
  const m = String(value || '').toLowerCase().match(/^(\d{1,2})(?::(\d{2}))?(am|pm)?$/);
  if (!m) return null;
  let hour = Number(m[1]);
  const minute = Number(m[2] || 0);
  if (minute > 59 || (m[3] ? hour < 1 || hour > 12 : hour > 23)) return null;
  if (m[3]) hour = hour % 12 + (m[3] === 'pm' ? 12 : 0);
  const now = moment.tz('America/Lima');
  const next = now.clone().hour(hour).minute(minute).second(0).millisecond(0);
  if (next.isSameOrBefore(now)) next.add(1, 'day');
  return next.valueOf();
}
export default {
  command: ['grupo'], category: 'group', description: 'Abre, cierra o programa el grupo (hora de Lima).', groupOnly: true, isAdmin: true, botAdmin: true,
  async run({ msg, sock, args, usedPrefix }) {
    iniciarHorarios(sock);
    if (args.length === 1 && ['abrir', 'cerrar'].includes(args[0]?.toLowerCase())) {
      const action = args[0].toLowerCase();
      await sock.groupSettingUpdate(msg.chat, action === 'cerrar' ? 'announcement' : 'not_announcement');
      return msg.reply(`🛡️ Grupo ${action === 'cerrar' ? 'cerrado' : 'abierto'}.`);
    }
    if (args[0]?.toLowerCase() === 'cancelar') { db.setChat(msg.chat, 'groupSchedule', []); return msg.reply('🛡️ Horarios cancelados.'); }
    const events = [];
    for (let i = 0; i < args.length; i += 2) {
      const action = args[i]?.toLowerCase(); const at = parseHora(args[i + 1]);
      if (!['abrir', 'cerrar'].includes(action) || !at) return msg.reply(`Uso: ${usedPrefix}grupo cerrar 10pm abrir 7am (hora de Lima).`);
      events.push({ action, at });
    }
    if (!events.length) return msg.reply(`Uso: ${usedPrefix}grupo cerrar 10pm abrir 7am. Para cancelar: ${usedPrefix}grupo cancelar.`);
    db.setChat(msg.chat, 'groupSchedule', events);
    return msg.reply('🛡️ Horarios programados una vez, hora de Lima.');
  },
};
