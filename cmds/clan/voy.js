import { candado } from '../../src/lib/clanDB.js';
export default { name:'voy', category:'clan', description:'Confirmar asistencia.', run: async (ctx)=> candado(ctx.gid) ? '❌ El sistema de Clan no está activo en este grupo.' : '✅ Has confirmado tu asistencia.' };
