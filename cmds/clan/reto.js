import { candado, normJid, getTarget } from '../../src/lib/clanDB.js';
import { enviarBotonesClan } from '../../src/lib/clanBotones.js';
export default { name:'reto', category:'clan', description:'Reta 1vs1 con botones reales.',
run: async (ctx)=>{
  const { sock, m, gid } = ctx;
  if(candado(gid)) return '❌ El sistema de Clan no está activo en este grupo.';
  const target = getTarget(m);
  if(!target) return '❌ Menciona a quién retar.';
  const rJid = normJid(target);
  await enviarBotonesClan(sock, gid, `⚔️ *RETO 1VS1*\n@${rJid.split('@')[0]} ha sido retado. ¿Aceptas?`, [{ id:'.acepto', text:'⚔️ Aceptar' }, { id:'.rechazo', text:'❌ Rechazar' }], m);
  return null;
}};
