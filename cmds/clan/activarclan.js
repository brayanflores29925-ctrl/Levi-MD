import { getClanDB, persistClan, isOwner } from '../../src/lib/clanDB.js';
export default { name:'activarclan', category:'clan', description:'Activa el sistema de clan (solo Owner).',
handler: async (sock, ctx)=>{
  const { sock, m, arg } = ctx;
  if(!isOwner((ctx.sender || m.key.participant || m.key.remoteJid), m)) return '❌ Solo el *Owner* puede usar este comando.';
  const args = arg.trim().split(/\s+/);
  if(args.length < 3) return 'Uso: #activarclan <ID_GRUPO> <ID_CLAN> <REGION>\nEj: #activarclan 1203630242@g.us 998877 IND';
  const db = getClanDB();
  const gid = args[0].includes('@g.us') ? args[0] : `${args[0]}@g.us`;
  if(!db[gid]) db[gid] = { miembros: {} };
  db[gid].clanId = args[1]; db[gid].region = args[2].toUpperCase(); db[gid].activo = true;
  persistClan();
  await sock.sendMessage(gid, { text: `🎉 *SISTEMA DE CLAN ACTIVADO*\nEl Owner ha activado las funciones. Escriban *#clan* para ver los comandos.` }).catch(()=>{});
  return `✅ *Licencia Activada*\nGrupo: ${gid}\nClan ID: ${args[1]} (${args[2].toUpperCase()})`;
}};
