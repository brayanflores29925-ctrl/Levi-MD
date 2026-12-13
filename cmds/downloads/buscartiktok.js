export default {
  command: ['buscartiktok', 'btt', 'buscartt'],
  category: 'downloads',
  description: 'Búsqueda de TikTok (temporalmente en mantenimiento).',
  run: async ({ msg }) => {
    return msg.reply(
      '❌ *Lo sentimos.*\n\n' +
      'Este comando se encuentra actualmente en mantenimiento. ' +
      'Por el momento no sabemos la hora ni el día en que volverá a estar disponible.\n\n' +
      'Agradecemos tu comprensión. ❤️'
    );
  }
};
