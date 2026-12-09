import { candado } from '../../src/lib/clanDB.js';
export default { name:'rechazo', category:'clan', description:'Rechazar reto.', run: async (ctx)=> candado(ctx.gid) ? '❌ El sistema de Clan no está activo en este grupo.' : '❌ Reto rechazado.' };
