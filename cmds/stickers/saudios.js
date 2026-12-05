export default {
  command: ['saudios'],
  category: 'stickers',
  description: 'Sticker con sonido, responde a un video o audio.',
  run: async ({ msg, args, text, usedPrefix }) => {
    try {
      if (!msg.quoted) return await msg.reply(`❌ Respondé a un video o audio con *${usedPrefix}saudios*\n\nEjemplo: mantené presionado el video > Responder > escribí *${usedPrefix}saudios*`);
      const buf = await msg.quoted.download().catch(() => null);
      if (!buf) return await msg.reply(`❌ No pude bajar ese video/audio. Mandalo de nuevo y respondelo con *${usedPrefix}saudios*`);
      // Lo mandamos como sticker animado
      return await msg.reply({ sticker: buf });
    } catch (e) {
      return await msg.reply(`❌ Error: ${e?.message || 'algo salió mal'}`);
    }
  },
};
