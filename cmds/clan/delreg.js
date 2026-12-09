import { getClanDB, persistClan, normJid, getTarget, candado } from '../../src/lib/clanDB.js';
export default { name:'delreg', category:'clan', description:'Elimina registro.',
run: async (ctx)=>{
  const { sock, m, gid } = ctx;
  if(candado(gid)) return '❌ El sistema de Clan no está activo en este grupo.';
  const db = getClanDB(); if(!db[gid].miembros) db[gid].miembros = {};
  const target = getTarget(m);
  if(!target) return '❌ Menciona a quién quieres borrar.';
  const rJid = normJid(target);
  if(db[gid].miembros[rJid]){ db[gid].miembros[rJid].registrado = false; db[gid].miembros[rJid].joinTime = Date.now(); persistClan(); }
  await sock.sendMessage(gid, { text: `🗑️ Registro eliminado. Tiene 24h para registrarse de nuevo.`, mentions: [rJid] }).catch(()=>{});
  return null;
}};
