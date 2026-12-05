export default {
  command: ['ppt'],
  category: 'juegos',
  description: 'Piedra papel o tijera',
  run: async ({ msg, args, text }) => {
    const raw = (text || args?.join(' ') || msg?.text || msg?.body || '').toLowerCase();
    const op = ['piedra','papel','tijera'];
    const user = op.find(o => raw.includes(o));
    if (!user) return await msg.reply(`✊✋✌️ Elegí: *#ppt piedra* / *#ppt papel* / *#ppt tijera*`);
    const bot = op[Math.floor(Math.random()*op.length)];
    let res = 'Empate 🤝';
    if ((user==='piedra'&&bot==='tijera')||(user==='papel'&&bot==='piedra')||(user==='tijera'&&bot==='papel')) res = '¡Ganaste! 🎉';
    if ((bot==='piedra'&&user==='tijera')||(bot==='papel'&&user==='piedra')||(bot==='tijera'&&user==='papel')) res = 'Perdiste 😅';
    return await msg.reply(`Vos: ${user}\nBot: ${bot}\n\n${res}`);
  },
};
