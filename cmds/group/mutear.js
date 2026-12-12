/** Levi-MD • SPDX-License-Identifier: AGPL-3.0-only */
import db from '../../src/services/ginko-db.js';
import { mismaPersona } from '#lib/lid';
import { numerosDeCreadores } from '../../src/lib/creadores.js';
import { botJid } from '#serialize';
export default {
  command: ['mutear', 'silenciarusuario', 'mute', 'silenciar'], category: 'group', description: 'Silencia o permite mensajes de un miembro.', groupOnly: true, isAdmin: true, botAdmin: true,
  async run({ msg, command, groupMetadata, sock }) {
    const target = msg.mentionedJid?.[0] || msg.quoted?.sender;
    if (!target) return msg.reply('Menciona o responde al usuario.');
    const p = groupMetadata?.participants?.find(x => [x.id, x.lid, x.phoneNumber].some(id => id && mismaPersona(id, target)));
    const owners = [...numerosDeCreadores(), ...(Array.isArray(global.owner) ? global.owner : [global.owner])].filter(Boolean).map(x => String(x).replace(/\D/g, '') + '@s.whatsapp.net');
    const protectedIds = [botJid(sock), groupMetadata?.owner, groupMetadata?.ownerPn, ...owners].filter(Boolean);
    const esMute = ['mutear', 'silenciarusuario', 'mute', 'silenciar'].includes(command);
    if (esMute && (!p || p.admin || protectedIds.some(id => mismaPersona(id, target)))) return msg.reply('No puedo mutear administradores ni usuarios fuera del grupo.');
    let list; try { list = JSON.parse(db.getChat(msg.chat).mutedUsers || '[]'); } catch { list = []; }
    if (!Array.isArray(list)) list = [];
    list = list.filter(id => !mismaPersona(id, target));
    if (esMute) list.push(target);
    db.setChat(msg.chat, 'mutedUsers', list);
    return msg.reply(`🛡️ Usuario ${esMute ? 'silenciado' : 'desilenciado'}.`);
  },
};
