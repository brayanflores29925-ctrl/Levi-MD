/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
import { getClanDB } from '../../src/lib/clanDB.js';
export default { name:'clan', category:'clan', description:'Menu del sistema de clan.',
handler: async (sock, ctx)=>{
  const gid = ctx.chatId;
  const db = getClanDB();
  const st = db[gid] || {};
  if(st.activo !== true) return '❌ El sistema de Clan no está activo en este grupo.';
  return `🛡️ *Sistema de Clan Free Fire*\n🆔 Clan: *${st.clanId || 'No configurado'}* | 🌍 Región: *${st.region || 'IND'}*\n\n` +
  `⚙️ *ADMINISTRADORES*\n` +
  `• #verificacion on/off\n` +
  `• #revisarclan\n` +
  `• #asistencia [texto]\n` +
  `• #sala <ID> <CLAVE> [min]\n` +
  `• #mvp\n` +
  `• #ganador @user\n` +
  `• #regmanual @user <NICK>\n` +
  `• #delreg @user\n\n` +
  `👤 *MIEMBROS*\n` +
  `• #reg <UID>\n` +
  `• #perfilff [UID | @user]\n` +
  `• #miembrosclan\n` +
  `• #rankingclan\n` +
  `• #fichaclan\n` +
  `• #reto @user\n` +
  `• #voy / #novoy\n` +
  `• #acepto / #rechazo\n\n` +
  `📊 *PUNTOS*\nKill = 1 · Victoria = 5 · MVP = 3 · Duelo = 2`;
}};
