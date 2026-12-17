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
  command: ['roblox'],
  category: 'fun',
  description: 'Ver perfil de Roblox.',
  run: async ({ msg, sock, args }) => {
    if (!args.length) return await sock.reply(msg.chat, `Uso: .roblox <usuario>\nEjemplo: .roblox Builderman`, msg);
    try {
      const { data: r } = await RBX.post('https://users.roblox.com/v1/usernames/users', { usernames: [args.join(' ')], excludeBannedUsers: false });
      if (!r.data.length) return await sock.reply(msg.chat, `❌ Usuario no encontrado.`, msg);
      const id = r.data[0].id;
      const [{ data: p }, { data: av }, { data: f1 }, { data: f2 }, { data: f3 }, { data: pr }] = await Promise.all([
        RBX.get(`https://users.roblox.com/v1/users/${id}`),
        RBX.get(`https://thumbnails.roblox.com/v1/users/avatar?userIds=${id}&size=420x420&format=Png&isCircular=false`),
        RBX.get(`https://friends.roblox.com/v1/users/${id}/friends/count`),
        RBX.get(`https://friends.roblox.com/v1/users/${id}/followers/count`),
        RBX.get(`https://friends.roblox.com/v1/users/${id}/followings/count`),
        RBX.post('https://presence.roblox.com/v1/presence/users', { userIds: [id] }).catch(() => ({ data: { userPresences: [] } }))
      ]);
      const pres = pr.userPresences[0];
      const estado = { 0: '🔴 Offline', 1: '🟢 Online', 2: '🎮 Jugando', 3: '🛠️ En Studio' }[pres?.userPresenceType] || 'Desconocido';
      const creado = new Date(p.created).toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' });
      const t = `🎮 *Perfil de Roblox*\n\n👤 *Usuario:* ${p.name}\n📛 *Display:* ${p.displayName}\n🆔 *ID:* ${p.id}\n✅ *Verificado:* ${p.hasVerifiedBadge ? 'Sí' : 'No'}\n🚫 *Baneado:* ${p.isBanned ? 'Sí' : 'No'}\n📅 *Creado:* ${creado}\n🟢 *Estado:* ${estado}\n\n👥 *Amigos:* ${f1.count}\n➕ *Seguidores:* ${f2.count}\n➖ *Siguiendo:* ${f3.count}\n\n📝 *Descripción:*\n${p.description || '—'}\n\n🔗 https://www.roblox.com/users/${p.id}/profile`;
      const img = av.data[0]?.imageUrl;
      if (img) await sock.sendMessage(msg.chat, { image: { url: img }, caption: t }, { quoted: msg });
      else await sock.reply(msg.chat, t, msg);
    } catch (e) { await sock.reply(msg.chat, `❌ Error: ${e.message}`, msg); }
  }
};
