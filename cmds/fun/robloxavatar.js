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
  command: ['robloxavatar'],
  category: 'fun',
  description: 'Ver avatar de Roblox.',
  run: async ({ msg, sock, args }) => {
    if (!args.length) return await sock.reply(msg.chat, `Uso: .robloxavatar <usuario>`, msg);
    try {
      const { data: r } = await RBX.post('https://users.roblox.com/v1/usernames/users', { usernames: [args.join(' ')], excludeBannedUsers: false });
      if (!r.data.length) return await sock.reply(msg.chat, `❌ Usuario no encontrado.`, msg);
      const id = r.data[0].id;
      const { data: av } = await RBX.get(`https://thumbnails.roblox.com/v1/users/avatar-headshot?userIds=${id}&size=720x720&format=Png&isCircular=false`);
      const img = av.data[0]?.imageUrl;
      if (!img) return await sock.reply(msg.chat, `❌ No se pudo obtener el avatar.`, msg);
      await sock.sendMessage(msg.chat, { image: { url: img }, caption: `🖼️ Avatar de *${r.data[0].name}*` }, { quoted: msg });
    } catch (e) { await sock.reply(msg.chat, `❌ Error: ${e.message}`, msg); }
  }
};
