/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
import { getClanDB, persistClan, isOwner, normJid } from '../../src/lib/clanDB.js';
export default { name:'quitarclan', category:'clan', ownerOnly: true, description:'Desactiva el sistema de clan (solo Owner).',
handler: async (sock, ctx)=>{
  const m = ctx.full;
  const gid = ctx.chatId || '';
  const sender = normJid(ctx.sender || m.key.participant || m.key.remoteJid);
  if(!isOwner(sender, m)) return '❌ Solo el *Owner* puede usar este comando.';
  const args = (ctx.arg || '').trim().split(/\s+/).filter(Boolean);
  let targetGid;
  if(args[0]){
    targetGid = args[0].includes('@g.us') ? args[0] : `${args[0]}@g.us`;
  } else if(gid.endsWith('@g.us')){
    targetGid = gid;
  } else {
    return 'Uso: #quitarclan <ID_GRUPO> (o ejecútalo dentro del grupo)';
  }
  const db = getClanDB();
  if(db[targetGid]){
    db[targetGid].activo = false;
    persistClan();
    if(targetGid !== gid){
      await sock.sendMessage(targetGid, { text: `⚠️ *SISTEMA DESACTIVADO*\nEl Owner ha retirado la licencia del Clan. Los comandos han sido bloqueados.` }).catch(()=>{});
    }
    return `🚫 *Licencia Desactivada*\nEl sistema de clan ha sido apagado en el grupo: ${targetGid}`;
  }
  return `⚠️ Ese grupo no tiene el sistema configurado.`;
}};
