export default {
  command: ['flipp'],
  category: 'juegos',
  description: 'Cara o sello',
  run: async ({ msg }) => {
    const r = Math.random() < 0.5 ? 'Cara 🪙' : 'Sello 👑';
    return await msg.reply(`🪙 Salió: *${r}*`);
  },
};
