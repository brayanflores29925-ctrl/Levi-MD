import { getClanDB, persistClan, normJid } from '../../src/lib/clanDB.js';
export default { name:'verificacion', category:'clan', description:'Activa/desactiva pedir UID al entrar (solo Admin).',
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
  const opcion = ((ctx.arg || '').trim().split(/\s+/)[0] || '').toLowerCase();
  if(opcion === 'on' || opcion === '1'){
    db[gid].verificacion = true; persistClan();
    return '✅ *Verificación ACTIVADA*.\nSe le pedirá el UID a los nuevos miembros al entrar.';
  } else if(opcion === 'off' || opcion === '0'){
    db[gid].verificacion = false; persistClan();
    return '❌ *Verificación DESACTIVADA*.\nLos miembros podrán entrar sin pedirles UID.';
  }
  const estado = db[gid].verificacion ? 'ON' : 'OFF';
  return `🔐 *Verificación actual:* ${estado}\n\nUso: #verificacion on/off`;
}};
