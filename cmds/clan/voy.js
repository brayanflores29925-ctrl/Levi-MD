import { candado } from '../../src/lib/clanDB.js';
export default { name:'voy', category:'clan', description:'Confirmar asistencia.', handler: async (sock, ctx)=> candado(ctx.chatId) ? '❌ El sistema de Clan no está activo en este grupo.' : '✅ Has confirmado tu asistencia.' };
