import { getClanDB, candado } from '../../src/lib/clanDB.js';
export default { name:'rankingclan', category:'clan', description:'Ranking clan.',
run: async (ctx)=>{
  const { sock, gid } = ctx;
  if(candado(gid)) return '❌ El sistema de Clan no está activo en este grupo.';
  const db = getClanDB(); const lista = Object.entries(db[gid].miembros||{}).filter(([,v])=>v.registrado);
  if(!lista.length) return '📭 Sin miembros registrados.';
  const texto = lista.map(([jid,v],i)=>`${i+1}. @${jid.split('@')[0]} - ${v.nick} (Puntos: ${v.puntos||0})`).join('\n');
  await sock.sendMessage(gid, { text: `🏆 *RANKING CLAN*\n\n${texto}`, mentions: lista.map(([jid])=>jid) });
  return null;
}};
