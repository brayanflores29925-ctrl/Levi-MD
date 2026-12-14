/** Levi-MD • SPDX-License-Identifier: AGPL-3.0-only */
import { mismaPersona } from '#lib/lid';
import { botJid } from '#serialize';
import { numerosDeCreadores } from '../../src/lib/creadores.js';

export default {
  // `kick` vive en cmds/group/kick.js (más completo: num/listnum). Tenerlo
  // también aquí hacía que uno de los dos nunca se ejecutara.
  command: ['sacar', 'expulsar'], category: 'group', description: 'Saca a un usuario del grupo y de la comunidad.', groupOnly: true, isAdmin: true, botAdmin: true,
  async run({ msg, sock, args, usedPrefix }) {
    const chat = msg.chat;

    // 1. Sacar por respuesta o por etiqueta o por número
    let target = null;

    // Por respuesta al mensaje
    if (msg.quoted && msg.quoted.sender) {
      target = msg.quoted.sender;
    } else if (msg.quoted && msg.quoted.participant) {
      target = msg.quoted.participant;
    }

    // Por etiqueta
    if (!target) {
      const mentioned = msg.mentionedJid || msg.mentions || [];
      if (mentioned.length > 0) target = mentioned[0];
    }

    // Por número: .sacar 504...
    if (!target && args[0]) {
      const num = String(args[0]).replace(/\D/g, "");
      if (num.length > 7) target = num + "@s.whatsapp.net";
    }

    if (!target) return msg.reply(`❌ Respondé al mensaje de la persona o usá:\n${usedPrefix}sacar @usuario`);

    const bot = botJid(sock);
    const sender = msg.sender || msg.author || msg.from;

    if (mismaPersona(target, sender)) return msg.reply("❌ No te podés sacar vos mismo.");
    if (mismaPersona(target, bot)) return msg.reply("❌ No me puedo sacar yo mismo.");

    const owners = [...numerosDeCreadores(), ...(Array.isArray(global.owner) ? global.owner : [global.owner])].filter(Boolean).map(x => String(x).replace(/\D/g, '') + '@s.whatsapp.net');
    if (owners.some(id => mismaPersona(target, id))) return msg.reply("❌ No podés sacar a un creador.");

    // 2. Verificar si el grupo es parte de una comunidad
    let communityId = null;
    try {
      const meta = await sock.groupMetadata(chat);
      if (meta.linkedParent) communityId = meta.linkedParent;
      if (meta.parent) communityId = meta.parent;
      // No sacar admins del grupo
      const p = meta.participants.find(x => mismaPersona(x.id, target) || (x.phoneNumber && mismaPersona(x.phoneNumber, target)));
      if (p?.admin) return msg.reply("❌ No podés sacar a un admin. Primero quítale admin con .demote");
    } catch {}

    // 3. Sacar del grupo
    try {
      await sock.groupParticipantsUpdate(chat, [target], "remove");
    } catch (e) {
      return msg.reply("❌ No pude sacarlo del grupo. ¿Soy admin?");
    }

    // 4. Si está en comunidad, sacarlo también de ahí
    if (communityId) {
      try {
        await sock.groupParticipantsUpdate(communityId, [target], "remove");
        return msg.reply(`✅ Sacado del grupo y de la comunidad.\n\n👤 @${target.split("@")[0]}`, { mentions: [target] });
      } catch {
        return msg.reply(`✅ Sacado del grupo.\n⚠️ No pude sacarlo de la comunidad, capaz no tengo permiso ahí.\n\n👤 @${target.split("@")[0]}`, { mentions: [target] });
      }
    }

    return msg.reply(`✅ Sacado del grupo.\nℹ️ Este grupo no está en una comunidad.\n\n👤 @${target.split("@")[0]}`, { mentions: [target] });
  },
};
