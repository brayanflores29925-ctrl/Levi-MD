export default { name:'idgrupo', category:'clan', description:'Muestra el ID del grupo.',
handler: async (sock, ctx)=>{
  const gid = ctx.chatId;
  if(!gid.endsWith('@g.us')) return '❌ Este comando solo funciona en grupos.';
  return `🆔 *ID de este grupo:*\n\n\`${gid}\`\n\n_Copia este ID y pásaselo al Owner para activar el sistema del Clan._`;
}};
