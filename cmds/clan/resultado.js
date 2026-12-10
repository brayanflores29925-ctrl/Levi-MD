/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
import { getClanDB, persistClan, normJid, getTarget, candado } from '../../src/lib/clanDB.js';
export default { name:'resultado', category:'clan', adminOnly: true, description:'Resultado reto.',
handler: async (sock, ctx)=>{
  const m = ctx.full; const gid = ctx.chatId;
  if(candado(gid)) return '❌ El sistema de Clan no está activo en este grupo.';
  const db = getClanDB(); const target = getTarget(m);
  if(!target) return 'Uso: #resultado @ganador';
  const rJid = normJid(target); if(!db[gid].miembros) db[gid].miembros = {};
  db[gid].miembros[rJid] = { ...db[gid].miembros[rJid], puntos: (db[gid].miembros[rJid]?.puntos||0)+2 };
  persistClan();
  await sock.sendMessage(gid, { text: `🏆 @${rJid.split('@')[0]} ganó y suma 2 puntos.`, mentions: [rJid] });
  return null;
}};
