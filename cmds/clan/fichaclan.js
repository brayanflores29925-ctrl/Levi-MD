import { getClanDB, normJid, getTarget, candado } from '../../src/lib/clanDB.js';
export default { name:'fichaclan', category:'clan', description:'Ficha miembro.',
run: async (ctx)=>{
  if(candado(ctx.gid)) return '❌ El sistema de Clan no está activo en este grupo.';
  const db = getClanDB(); const target = getTarget(ctx.m);
  const jid = target ? normJid(target) : normJid(ctx.m.key.participant || ctx.m.key.remoteJid);
  const d = db[ctx.gid].miembros?.[jid];
  if(!d || !d.registrado) return '❌ Ese usuario no está registrado. Usa #reg <UID>';
  return `🛡️ *FICHA CLAN*\n👤 Nick: *${d.nick}*\n🆔 UID: *${d.uid}*\n⭐ Puntos: *${d.puntos||0}*`;
}};
