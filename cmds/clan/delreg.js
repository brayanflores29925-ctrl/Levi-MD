/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
import { getClanDB, persistClan, normJid, getTarget, candado } from '../../src/lib/clanDB.js';
export default { name:'delreg', category:'clan', adminOnly: true, description:'Elimina registro.',
handler: async (sock, ctx)=>{
  const m = ctx.full; const gid = ctx.chatId;
  if(candado(gid)) return '❌ El sistema de Clan no está activo en este grupo.';
  const db = getClanDB(); if(!db[gid].miembros) db[gid].miembros = {};
  const target = getTarget(m);
  if(!target) return '❌ Menciona a quién quieres borrar.';
  const rJid = normJid(target);
  if(db[gid].miembros[rJid]){ db[gid].miembros[rJid].registrado = false; db[gid].miembros[rJid].joinTime = Date.now(); persistClan(); }
  await sock.sendMessage(gid, { text: `🗑️ Registro eliminado. Tiene 24h para registrarse de nuevo.`, mentions: [rJid] }).catch(()=>{});
  return null;
}};
