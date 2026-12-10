/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
import { getClanDB, persistClan, normJid, getTarget, getFFProfile, candado } from '../../src/lib/clanDB.js';
export default { name:'reg', category:'clan', description:'Registra tu UID.',
handler: async (sock, ctx)=>{
  const m = ctx.full; const arg = ctx.arg || ''; const gid = ctx.chatId;
  if(candado(gid)) return '❌ El sistema de Clan no está activo en este grupo.';
  const db = getClanDB(); if(!db[gid].miembros) db[gid].miembros = {};
  const sender = normJid((ctx.sender || m.key.participant || m.key.remoteJid));
  const target = getTarget(m);
  if(target && sender !== normJid(target) && !ctx.isAdmin) return '❌ Solo admins registran a otros.';
  const uid = arg.trim().split(/\s+/)[0];
  if(!uid) return 'Uso: #reg <UID>';
  const p = await getFFProfile(uid, db[gid].region || 'IND');
  if(!p) return '❌ Cuenta no encontrada en Free Fire.';
  const rJid = target ? normJid(target) : sender;
  db[gid].miembros[rJid] = { ...db[gid].miembros[rJid], uid: p.accountid, nick: p.nickname, registrado: true, ultimaActividad: Date.now(), joinTime: db[gid].miembros[rJid]?.joinTime || Date.now() };
  persistClan(); return `✅ *Registro exitoso*\nJugador: *${p.nickname}*\nNivel: ${p.level}`;
}};
