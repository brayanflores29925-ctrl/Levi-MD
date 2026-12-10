/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
import { candado } from '../../src/lib/clanDB.js';
export default { name:'mvp', category:'clan', description:'Encuesta MVP.',
handler: async (sock, ctx)=>{
  const gid = ctx.chatId;
  if(candado(gid)) return '❌ El sistema de Clan no está activo en este grupo.';
  const meta = await sock.groupMetadata(gid).catch(()=>null);
  if(!meta) return '❌ No pude obtener los participantes.';
  const values = meta.participants.slice(0,12).map(p=>`@${p.id.split('@')[0]}`);
  await sock.sendMessage(gid, { poll: { name: `🏆 ¿Quién fue el MVP?`, values, selectableCount: 1 } }).catch(()=>{});
  return null;
}};
