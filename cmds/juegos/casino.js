export default {
  command: ['casino'],
  category: 'juegos',
  description: 'Casino',
  run: async ({ msg }) => {
    const slots = ['🍒','🍋','🔔','⭐','💎','🍇'];
    const r = [0,1,2].map(()=> slots[Math.floor(Math.random()*slots.length)]);
    const win = r[0]===r[1] && r[1]===r[2];
    return await msg.reply(`🎰 | ${r.join(' | ')}\n\n${win ? '¡JACKPOT! 🎉💰' : 'Suerte la próxima 😅'}`);
  },
};
