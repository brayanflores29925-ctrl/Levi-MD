/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
import { getClanDB, normJid, getTarget, candado } from '../../src/lib/clanDB.js';
export default { name:'fichaclan', category:'clan', description:'Ficha miembro.',
handler: async (sock, ctx)=>{
  if(candado(ctx.chatId)) return '❌ El sistema de Clan no está activo en este grupo.';
  const db = getClanDB(); const target = getTarget(ctx.full);
  const jid = target ? normJid(target) : normJid(ctx.full.key.participant || ctx.full.key.remoteJid);
  const d = db[ctx.chatId].miembros?.[jid];
  if(!d || !d.registrado) return '❌ Ese usuario no está registrado. Usa #reg <UID>';
  return `🛡️ *FICHA CLAN*\n👤 Nick: *${d.nick}*\n🆔 UID: *${d.uid}*\n⭐ Puntos: *${d.puntos||0}*`;
}};
