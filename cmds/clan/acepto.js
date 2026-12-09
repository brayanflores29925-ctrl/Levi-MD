import { candado } from '../../src/lib/clanDB.js';
export default { name:'acepto', category:'clan', description:'Aceptar reto.', run: async (ctx)=> candado(ctx.gid) ? '❌ El sistema de Clan no está activo en este grupo.' : '⚔️ ¡Reto aceptado!' };
