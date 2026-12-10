/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
export default { name:'idgrupo', category:'clan', description:'Muestra el ID del grupo.',
handler: async (sock, ctx)=>{
  const gid = ctx.chatId;
  if(!gid.endsWith('@g.us')) return '❌ Este comando solo funciona en grupos.';
  return `🆔 *ID de este grupo:*\n\n\`${gid}\`\n\n_Copia este ID y pásaselo al Owner para activar el sistema del Clan._`;
}};
