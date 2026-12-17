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
  command: ['robloxid'],
  category: 'fun',
  description: 'Ver perfil de Roblox por ID.',
  run: async ({ msg, sock, args }) => {
    const id = parseInt(args[0]);
    if (!id) return await sock.reply(msg.chat, `Uso: .robloxid <id>\nEjemplo: .robloxid 1`, msg);
    try {
      const [{ data: p }, { data: av }] = await Promise.all([
        RBX.get(`https://users.roblox.com/v1/users/${id}`),
        RBX.get(`https://thumbnails.roblox.com/v1/users/avatar-headshot?userIds=${id}&size=420x420&format=Png&isCircular=false`)
      ]);
      const t = `🎮 *Perfil por ID*\n\n👤 *Usuario:* ${p.name}\n📛 *Display:* ${p.displayName}\n🆔 *ID:* ${p.id}\n📅 *Creado:* ${new Date(p.created).toLocaleDateString('es-ES')}\n\n📝 ${p.description || '—'}\n\n🔗 https://www.roblox.com/users/${p.id}/profile`;
      const img = av.data[0]?.imageUrl;
      if (img) await sock.sendMessage(msg.chat, { image: { url: img }, caption: t }, { quoted: msg });
      else await sock.reply(msg.chat, t, msg);
    } catch (e) { await sock.reply(msg.chat, `❌ Error: ${e.message}`, msg); }
  }
};
