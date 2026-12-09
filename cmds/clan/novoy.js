import { candado } from '../../src/lib/clanDB.js';
export default { name:'novoy', category:'clan', description:'Rechazar asistencia.', run: async (ctx)=> candado(ctx.gid) ? '❌ El sistema de Clan no está activo en este grupo.' : '❌ Has rechazado la asistencia.' };
