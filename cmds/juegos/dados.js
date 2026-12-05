export default {
  command: ['dados'],
  category: 'juegos',
  description: 'Lanza dados',
  run: async ({ msg }) => {
    const d1 = Math.floor(Math.random()*6)+1;
    const d2 = Math.floor(Math.random()*6)+1;
    return await msg.reply(`🎲 Lanzaste: ${d1} y ${d2}\nTotal: *${d1+d2}*`);
  },
};
