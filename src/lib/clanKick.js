/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
import { getClanDB, persistClan, normJid } from './clanDB.js';
export function trackJoinFF(id, participants, action){
  if(action !== 'add') return;
  const db = getClanDB(); if(!db[id]) return;
  if(!db[id].miembros) db[id].miembros = {};
  for(const jid of participants){
    const t = normJid(jid);
    if(!db[id].miembros[t]) db[id].miembros[t] = { uid: null, nick: 'No registrado', registrado: false, fechaRegistro: 0, ultimaActividad: Date.now(), joinTime: Date.now() };
  }
  persistClan();
}
export function updateActivityFF(gid, senderJid){
  const db = getClanDB();
  const jid = normJid(senderJid);
  if(db[gid]?.miembros?.[jid]){ db[gid].miembros[jid].ultimaActividad = Date.now(); persistClan(); }
}
export function iniciarKickCheckerFF(sock){
  setInterval(async ()=>{
    const db = getClanDB(); const ahora = Date.now(); const H24 = 24*3600000; const H48 = 48*3600000;
    for(const gid of Object.keys(db)){
      if(!db[gid].activo || !db[gid].miembros) continue;
      const meta = await sock.groupMetadata(gid).catch(()=>null); if(!meta) continue;
      for(const [jid, data] of Object.entries(db[gid].miembros)){
        if(!data.joinTime) continue;
        const part = meta.participants.find(p=>normJid(p.id)===jid);
        if(!part) continue; if(part.admin) continue;
        if(!data.registrado && (ahora - data.joinTime) >= H24){
          await sock.sendMessage(gid, { text: `🚫 *@${jid.split('@')[0]}* ha sido eliminado por no registrarse en 24 horas.\n\n⚠️ *Si es un error, contacta a un administrador.*`, mentions: [jid] }).catch(()=>{});
          await sock.groupParticipantsUpdate(gid, [jid], 'remove').catch(()=>{});
          delete db[gid].miembros[jid]; persistClan(); continue;
        }
        if(data.registrado && (ahora - data.ultimaActividad) >= H48){
          await sock.sendMessage(gid, { text: `🚫 *@${jid.split('@')[0]}* ha sido eliminado por inactividad (48h sin hablar).\n\n⚠️ *Si es un error, contacta a un administrador.*`, mentions: [jid] }).catch(()=>{});
          await sock.groupParticipantsUpdate(gid, [jid], 'remove').catch(()=>{});
          delete db[gid].miembros[jid]; persistClan();
        }
      }
    }
  }, 3600000);
}
