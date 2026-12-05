export default {
  command: ['ppt'],
  category: 'juegos',
  description: 'Piedra papel o tijera',
  run: async ({ msg, args }) => {
    const op = ['piedra','papel','tijera'];
    const user = (args[0]||'').toLowerCase();
    if (!op.includes(user)) return await msg.reply(`✊✋✌️ Elegí: *#ppt piedra* / *#ppt papel* / *#ppt tijera*`);
    const bot = op[Math.floor(Math.random()*op.length)];
    let res = 'Empate 🤝';
    if ((user==='piedra'&&bot==='tijera')||(user==='papel'&&bot==='piedra')||(user==='tijera'&&bot==='papel')) res = '¡Ganaste! 🎉';
    if ((bot==='piedra'&&user==='tijera')||(bot==='papel'&&user==='piedra')||(bot==='tijera'&&user==='papel')) res = 'Perdiste 😅';
    return await msg.reply(`Vos: ${user}\nBot: ${bot}\n\n${res}`);
  },
};
