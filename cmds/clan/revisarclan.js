import { getClanDB, normJid } from '../../src/lib/clanDB.js';
export default { name:'revisarclan', category:'clan', description:'Muestra el estado del clan (solo Admin).',
handler: async (sock, ctx)=>{
  const m = ctx.full; const gid = ctx.chatId;
  const db = getClanDB();
  let esAdmin = ctx.isAdmin === true;
  if(!esAdmin){
    const meta = await sock.groupMetadata(gid).catch(()=>null);
    const sender = normJid(ctx.sender || m.key.participant || m.key.remoteJid);
    esAdmin = !!meta?.participants?.find(p=>normJid(p.id)===sender && p.admin);
  }
  if(!esAdmin) return '❌ Solo los administradores pueden usar este comando.';
  if(db[gid]?.activo !== true) return '❌ El sistema de Clan no está activo.';
  const miembros = db[gid].miembros || {};
  const ahora = Date.now(); const H48 = 48*3600000;
  let noRegistrados = 0, inactivos = 0, activos = 0;
  for(const [, data] of Object.entries(miembros)){
    if(!data.registrado) noRegistrados++;
    else if((ahora - (data.ultimaActividad || 0)) >= H48) inactivos++;
    else activos++;
  }
  return `🔍 *Revisión del Clan*\n\n` +
  `✅ Miembros activos: *${activos}*\n` +
  `⚠️ Registrados inactivos (48h): *${inactivos}*\n` +
  `🚨 No registrados (24h para kick): *${noRegistrados}*\n\n` +
  `_El bot expulsará a los inactivos y no registrados automáticamente cuando se cumpla el tiempo._`;
}};
