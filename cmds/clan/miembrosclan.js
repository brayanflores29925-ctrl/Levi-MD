/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
import { getClanDB, candado } from '../../src/lib/clanDB.js';
export default { name:'miembrosclan', category:'clan', description:'Lista miembros.',
handler: async (sock, ctx)=>{
  const gid = ctx.chatId;
  if(candado(gid)) return '❌ El sistema de Clan no está activo en este grupo.';
  const db = getClanDB(); const lista = db[gid].miembros || {};
  const keys = Object.keys(lista).filter(j => lista[j].registrado);
  if(!keys.length) return '📭 Sin miembros registrados.';
  const texto = keys.map((jid,i)=>`${i+1}. @${jid.split('@')[0]} (${lista[jid].nick})`).join('\n');
  await sock.sendMessage(gid, { text: `👥 *Miembros (${keys.length})*\n\n${texto}`, mentions: keys }).catch(()=>{});
  return null;
}};
