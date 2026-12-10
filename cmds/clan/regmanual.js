/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
import { getClanDB, persistClan, normJid, getTarget, candado } from '../../src/lib/clanDB.js';
export default { name:'regmanual', category:'clan', adminOnly: true, description:'Registro manual.',
handler: async (sock, ctx)=>{
  const m = ctx.full; const arg = ctx.arg || ''; const gid = ctx.chatId;
  if(candado(gid)) return '❌ El sistema de Clan no está activo en este grupo.';
  const db = getClanDB(); if(!db[gid].miembros) db[gid].miembros = {};
  const target = getTarget(m); const nick = arg.trim();
  if(!target || !nick) return 'Uso: #regmanual @usuario <NICK>';
  const rJid = normJid(target);
  db[gid].miembros[rJid] = { ...db[gid].miembros[rJid], uid: 'MANUAL', nick, registrado: true, ultimaActividad: Date.now(), joinTime: db[gid].miembros[rJid]?.joinTime || Date.now() };
  persistClan(); return `✅ *Registro manual*\nJugador: *${nick}*`;
}};
