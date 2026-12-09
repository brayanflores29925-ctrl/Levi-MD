import { candado } from '../../src/lib/clanDB.js';
export default { name:'rechazo', category:'clan', description:'Rechazar reto.', handler: async (sock, ctx)=> candado(ctx.chatId) ? '❌ El sistema de Clan no está activo en este grupo.' : '❌ Reto rechazado.' };
