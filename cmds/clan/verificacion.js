import { getClanDB, normJid, candado } from '../../src/lib/clanDB.js';
export default { name:'verificacion', category:'clan', description:'Verifica registro.',
run: async (ctx)=>{
  if(candado(ctx.gid)) return '❌ El sistema de Clan no está activo en este grupo.';
  const db = getClanDB(); const sender = normJid(ctx.m.key.participant || ctx.m.key.remoteJid);
  const d = db[ctx.gid].miembros?.[sender];
  return d?.registrado ? `✅ Estás registrado como *${d.nick}* (UID: ${d.uid})` : '❌ No estás registrado. Usa #reg <UID>';
}};
