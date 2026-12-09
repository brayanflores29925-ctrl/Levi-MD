import { candado } from '../../src/lib/clanDB.js';
export default { name:'acepto', category:'clan', description:'Aceptar reto.', handler: async (sock, ctx)=> candado(ctx.chatId) ? '❌ El sistema de Clan no está activo en este grupo.' : '⚔️ ¡Reto aceptado!' };
