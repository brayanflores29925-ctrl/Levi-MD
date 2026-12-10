/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
import { candado } from '../../src/lib/clanDB.js';
import { enviarBotonesClan } from '../../src/lib/clanBotones.js';
export default { name:'asistencia', category:'clan', description:'Asistencia con botones reales.',
handler: async (sock, ctx)=>{
  const m = ctx.full; const arg = ctx.arg || ''; const gid = ctx.chatId;
  if(candado(gid)) return '❌ El sistema de Clan no está activo en este grupo.';
  const texto = arg.trim() || 'Partida programada';
  await enviarBotonesClan(sock, gid, `⚔️ *ASISTENCIA*\n\n${texto}\n\n¿Vas a jugar?`, [{ id:'.voy', text:'✅ Voy' }, { id:'.novoy', text:'❌ No voy' }], m);
  return null;
}};
