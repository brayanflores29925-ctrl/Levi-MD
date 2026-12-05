export default {
  command: ['enigma'],
  category: 'juegos',
  description: 'Resuelve el enigma',
  run: async ({ msg }) => {
    return await msg.reply(`🧩 *ENIGMA*\n\nTengo cara pero no hablo, tengo manos pero no toco. ¿Qué soy?`);
  },
};
