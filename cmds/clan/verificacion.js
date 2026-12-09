import { getClanDB, normJid, candado } from '../../src/lib/clanDB.js';
export default { name:'verificacion', category:'clan', description:'Verifica registro.',
handler: async (sock, ctx)=>{
  if(candado(ctx.chatId)) return '❌ El sistema de Clan no está activo en este grupo.';
  const db = getClanDB(); const sender = normJid(ctx.full.key.participant || ctx.full.key.remoteJid);
  const d = db[ctx.chatId].miembros?.[sender];
  return d?.registrado ? `✅ Estás registrado como *${d.nick}* (UID: ${d.uid})` : '❌ No estás registrado. Usa #reg <UID>';
}};
