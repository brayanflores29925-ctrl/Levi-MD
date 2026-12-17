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
  command: ['robloxstatus'],
  category: 'fun',
  description: 'Ver si un usuario de Roblox esta online.',
  run: async ({ msg, sock, args }) => {
    if (!args.length) return await sock.reply(msg.chat, `Uso: .robloxstatus <usuario>`, msg);
    try {
      const { data: r } = await RBX.post('https://users.roblox.com/v1/usernames/users', { usernames: [args.join(' ')], excludeBannedUsers: false });
      if (!r.data.length) return await sock.reply(msg.chat, `❌ Usuario no encontrado.`, msg);
      const id = r.data[0].id;
      const { data: pr } = await RBX.post('https://presence.roblox.com/v1/presence/users', { userIds: [id] });
      const p = pr.userPresences[0];
      const estado = { 0: '🔴 Offline', 1: '🟢 Online', 2: '🎮 Jugando', 3: '🛠️ En Studio' }[p?.userPresenceType] || 'Desconocido';
      await sock.reply(msg.chat, `🟢 *Estado de ${r.data[0].name}*\n\n${estado}`, msg);
    } catch (e) { await sock.reply(msg.chat, `❌ Error: ${e.message}`, msg); }
  }
};
