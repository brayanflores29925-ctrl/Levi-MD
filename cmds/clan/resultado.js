import { getClanDB, persistClan, normJid, getTarget, candado } from '../../src/lib/clanDB.js';
export default { name:'resultado', category:'clan', description:'Resultado reto.',
run: async (ctx)=>{
  const { sock, m, gid } = ctx;
  if(candado(gid)) return '❌ El sistema de Clan no está activo en este grupo.';
  const db = getClanDB(); const target = getTarget(m);
  if(!target) return 'Uso: #resultado @ganador';
  const rJid = normJid(target); if(!db[gid].miembros) db[gid].miembros = {};
  db[gid].miembros[rJid] = { ...db[gid].miembros[rJid], puntos: (db[gid].miembros[rJid]?.puntos||0)+2 };
  persistClan();
  await sock.sendMessage(gid, { text: `🏆 @${rJid.split('@')[0]} ganó y suma 2 puntos.`, mentions: [rJid] });
  return null;
}};
