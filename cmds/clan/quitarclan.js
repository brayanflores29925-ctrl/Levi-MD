import { getClanDB, persistClan, isOwner } from '../../src/lib/clanDB.js';
export default { name:'quitarclan', category:'clan', description:'Desactiva el sistema de clan (solo Owner).',
handler: async (sock, ctx)=>{
  const { sock, m, arg } = ctx;
  if(!isOwner((ctx.sender || m.key.participant || m.key.remoteJid), m)) return '❌ Solo el *Owner* puede usar este comando.';
  const args = arg.trim().split(/\s+/);
  if(!args[0]) return 'Uso: #quitarclan <ID_GRUPO>';
  const db = getClanDB();
  const gid = args[0].includes('@g.us') ? args[0] : `${args[0]}@g.us`;
  if(db[gid]){ db[gid].activo = false; persistClan(); await sock.sendMessage(gid, { text: `⚠️ *SISTEMA DESACTIVADO*\nEl Owner ha retirado la licencia del Clan.` }).catch(()=>{}); return `🚫 Sistema desactivado en el grupo: ${gid}`; }
  return `⚠️ Ese grupo no tiene el sistema configurado.`;
}};
