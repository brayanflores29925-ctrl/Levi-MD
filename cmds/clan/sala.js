import { candado } from '../../src/lib/clanDB.js';
export default { name:'sala', category:'clan', description:'Crea sala.',
handler: async (sock, ctx)=>{
  const gid = ctx.chatId;
  const arg = ctx.arg || '';
  if(candado(gid)) return '❌ El sistema de Clan no está activo en este grupo.';
  const args = arg.trim().split(/\s+/).filter(Boolean);
  if(args.length < 2) return 'Uso: #sala <ID> <CLAVE> [min]';
  const [id, clave] = args; const min = parseInt(args[2]) || 5;
  setTimeout(()=> sock.sendMessage(gid, { text: `⏰ *RECORDATORIO*\n🆔 ID: *${id}*\n🔑 Clave: *${clave}*\n¡Entren ya!` }).catch(()=>{}), min*60000);
  return `🎮 *SALA CREADA*\n🆔 ID: *${id}*\n🔑 Clave: *${clave}*\n⏰ Recordatorio en ${min} min.`;
}};
