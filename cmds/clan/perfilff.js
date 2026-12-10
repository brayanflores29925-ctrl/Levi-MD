/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
import { getClanDB, normJid, getTarget, getFFProfile, candado } from '../../src/lib/clanDB.js';
export default { name:'perfilff', category:'clan', description:'Ver perfil FF.',
handler: async (sock, ctx)=>{
  const m = ctx.full; const arg = ctx.arg || ''; const gid = ctx.chatId;
  if(candado(gid)) return '❌ El sistema de Clan no está activo en este grupo.';
  const db = getClanDB(); const target = getTarget(m);
  let uid = target ? db[gid].miembros?.[normJid(target)]?.uid : arg.trim().split(/\s+/)[0];
  if(!uid || uid === 'MANUAL') return '❌ UID no encontrado o usuario no registrado.';
  const p = await getFFProfile(uid, db[gid].region || 'IND');
  if(!p) return '❌ Perfil no encontrado.';
  const texto = `🎮 *Perfil de ${p.nickname}*\n🆔 *UID:* ${p.accountid}\n⭐ *Nivel:* ${p.level}\n❤️ *Likes:* ${p.liked}`;
  const avatar = p.headpic ? `https://freefireinfo-zy9l.onrender.com/api/v1/headpic/${p.headpic}.png` : `https://ui-avatars.com/api/?name=${encodeURIComponent(p.nickname)}&background=random`;
  await sock.sendMessage(gid, { image: { url: avatar }, caption: texto }, { quoted: m }).catch(()=> sock.sendMessage(gid, { text: texto }, { quoted: m }));
  return null;
}};
