/** SPDX-License-Identifier: AGPL-3.0-only */
import axios from 'axios';
const RBX = axios.create({ timeout: 15000, headers: { 'User-Agent': 'Mozilla/5.0' } });
RBX.interceptors.response.use(r => r, async e => {
  const cfg = e.config;
  if (e.response?.status === 429 && cfg && !cfg._retry) {
    cfg._retry = true;
    const espera = Number(e.response.headers?.['retry-after'] || 3) * 1000;
    await new Promise(r => setTimeout(r, Math.min(espera, 8000)));
    return RBX(cfg);
  }
  throw e;
});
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
      const [{ data: a }, { data: b }, { data: c }, av] = await Promise.all([
        RBX.get(`https://friends.roblox.com/v1/users/${id}/friends/count`),
        RBX.get(`https://friends.roblox.com/v1/users/${id}/followers/count`),
        RBX.get(`https://friends.roblox.com/v1/users/${id}/followings/count`),
        RBX.get(`https://thumbnails.roblox.com/v1/users/avatar?userIds=${id}&size=420x420&format=Png&isCircular=false`).catch(() => null)
      ]);
      const texto = `👥 *Social de ${r.data[0].name}*\n\n• Amigos: *${a.count}*\n• Seguidores: *${b.count}*\n• Siguiendo: *${c.count}*`;
      const img = av?.data?.data?.[0]?.imageUrl;
      if (img) await sock.sendMessage(msg.chat, { image: { url: img }, caption: texto }, { quoted: msg });
      else await sock.reply(msg.chat, texto, msg);
    } catch (e) { await sock.reply(msg.chat, e.response?.status === 429 ? '⏳ Roblox está limitando las peticiones (429). Esperá unos segundos y probá de nuevo.' : `❌ Error: ${e.message}`, msg); }
  }
};
