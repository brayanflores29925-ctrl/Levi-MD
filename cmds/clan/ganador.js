/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
import { candado, normJid, getTarget } from '../../src/lib/clanDB.js';
export default { name:'ganador', category:'clan', adminOnly: true, description:'Marca ganador.',
handler: async (sock, ctx)=>{
  const m = ctx.full; const gid = ctx.chatId;
  if(candado(gid)) return '❌ El sistema de Clan no está activo en este grupo.';
  const target = getTarget(m);
  if(!target) return '❌ Menciona al ganador.';
  const rJid = normJid(target);
  await sock.sendMessage(gid, { text: `🏆 @${rJid.split('@')[0]} ha ganado y se lleva 2 puntos.`, mentions: [rJid] }).catch(()=>{});
  return null;
}};
