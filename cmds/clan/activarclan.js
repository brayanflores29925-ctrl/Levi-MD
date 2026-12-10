/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
import { getClanDB, persistClan, isOwner, normJid } from '../../src/lib/clanDB.js';
export default { name:'activarclan', category:'clan', ownerOnly: true, description:'Activa el sistema de clan (solo Owner).',
handler: async (sock, ctx)=>{
  const m = ctx.full;
  const gid = ctx.chatId || '';
  const sender = normJid(ctx.sender || m.key.participant || m.key.remoteJid);
  if(!isOwner(sender, m)) return '❌ Solo el *Owner* puede usar este comando.';
  const args = (ctx.arg || '').trim().split(/\s+/).filter(Boolean);
  let targetGid, clanId, region;
  if(args.length >= 3){
    targetGid = args[0].includes('@g.us') ? args[0] : `${args[0]}@g.us`;
    clanId = args[1]; region = args[2].toUpperCase();
  } else if(args.length === 2 && gid.endsWith('@g.us')){
    targetGid = gid; clanId = args[0]; region = args[1].toUpperCase();
  } else {
    return 'Uso:\nDesde el grupo: #activarclan <ID_CLAN> <REGION>\nDesde fuera: #activarclan <ID_GRUPO> <ID_CLAN> <REGION>';
  }
  const db = getClanDB();
  if(!db[targetGid]) db[targetGid] = { miembros: {} };
  db[targetGid].clanId = clanId; db[targetGid].region = region; db[targetGid].activo = true;
  persistClan();
  if(targetGid !== gid){
    await sock.sendMessage(targetGid, { text: `🎉 *SISTEMA DE CLAN ACTIVADO*\nEl Owner ha activado las funciones para este grupo.\nEscriban *#clan* para ver los comandos disponibles.` }).catch(()=>{});
  }
  return `✅ *Licencia Activada*\nGrupo: ${targetGid}\nClan ID: *${clanId}*\nRegión: *${region}*`;
}};
