export default {
  command: ['juegospro'],
  category: 'juegos',
  description: 'Menu juegos pro',
  run: async ({ msg }) => {
    return await msg.reply(`🎮 *JUEGOS PRO*\n\n🎲 *#ppt* - Piedra, papel o tijera\n🎲 *#dados* - Lanza dados\n🪙 *#flipp* - Cara o sello\n\nMás juegos en camino...`);
  },
};
