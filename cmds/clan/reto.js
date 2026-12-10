/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
import { candado, normJid, getTarget } from '../../src/lib/clanDB.js';
import { enviarBotonesClan } from '../../src/lib/clanBotones.js';
export default { name:'reto', category:'clan', adminOnly: true, description:'Reta 1vs1 con botones reales.',
handler: async (sock, ctx)=>{
  const m = ctx.full; const gid = ctx.chatId;
  if(candado(gid)) return '❌ El sistema de Clan no está activo en este grupo.';
  const target = getTarget(m);
  if(!target) return '❌ Menciona a quién retar.';
  const rJid = normJid(target);
  await enviarBotonesClan(sock, gid, `⚔️ *RETO 1VS1*\n@${rJid.split('@')[0]} ha sido retado. ¿Aceptas?`, [{ id:'.acepto', text:'⚔️ Aceptar' }, { id:'.rechazo', text:'❌ Rechazar' }], m);
  return null;
}};
