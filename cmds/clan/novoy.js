import { candado } from '../../src/lib/clanDB.js';
export default { name:'novoy', category:'clan', description:'Rechazar asistencia.', handler: async (sock, ctx)=> candado(ctx.chatId) ? '❌ El sistema de Clan no está activo en este grupo.' : '❌ Has rechazado la asistencia.' };
