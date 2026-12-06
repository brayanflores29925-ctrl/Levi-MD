/** SPDX-License-Identifier: AGPL-3.0-only */
import axios from 'axios';
const RBX = axios.create({ timeout: 15000 });
export default {
  command: ['robloxamigos'],
  category: 'fun',
  description: 'Ver amigos y seguidores de Roblox.',
  run: async ({ msg, sock, args }) => {
    if (!args.length) return await sock.reply(msg.chat, `Uso: .robloxamigos <usuario>`, msg);
    try {
      const { data: r } = await RBX.post('https://users.roblox.com/v1/usernames/users', { usernames: [args.join(' ')], excludeBannedUsers: false });
      if (!r.data.length) return await sock.reply(msg.chat, `❌ Usuario no encontrado.`, msg);
      const id = r.data[0].id;
      const [{ data: a }, { data: b }, { data: c }] = await Promise.all([
        RBX.get(`https://friends.roblox.com/v1/users/${id}/friends/count`),
        RBX.get(`https://friends.roblox.com/v1/users/${id}/followers/count`),
        RBX.get(`https://friends.roblox.com/v1/users/${id}/followings/count`)
      ]);
      await sock.reply(msg.chat, `👥 *Social de ${r.data[0].name}*\n\n• Amigos: *${a.count}*\n• Seguidores: *${b.count}*\n• Siguiendo: *${c.count}*`, msg);
    } catch (e) { await sock.reply(msg.chat, `❌ Error: ${e.message}`, msg); }
  }
};
