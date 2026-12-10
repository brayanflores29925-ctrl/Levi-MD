/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
import { candado } from '../../src/lib/clanDB.js';
export default { name:'novoy', category:'clan', description:'Rechazar asistencia.', handler: async (sock, ctx)=> candado(ctx.chatId) ? '❌ El sistema de Clan no está activo en este grupo.' : '❌ Has rechazado la asistencia.' };
