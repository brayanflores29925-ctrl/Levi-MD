export default {
  command: ['saudios'],
  category: 'stickers',
  description: 'Sticker con sonido, manda el video con .saudios o responde a un video/audio.',
  run: async ({ msg, usedPrefix }) => {
    try {
      // 1. Si mandaste el video CON el comando (video + caption .saudios)
      // 2. Si respondiste a un video/audio con .saudios
      let target = null;
      let donde = '';
      if (msg.quoted) { target = msg.quoted; donde = 'respondido'; }
      else if (msg.download) { target = msg; donde = 'propio'; }

      if (!target) return await msg.reply(`❌ Mandá un video/audio con *${usedPrefix}saudios* o respondé a uno con *${usedPrefix}saudios*\n\n2 formas:\n1️⃣ Mandás el video y le ponés de texto *.saudios*\n2️⃣ Mantenés presionado el video > Responder > *.saudios*`);

      const buf = await target.download().catch(() => null);
      if (!buf) return await msg.reply(`❌ No pude bajar ese video/audio (${donde}). Mandalo de nuevo.`);

      return await msg.reply({ sticker: buf });
    } catch (e) {
      return await msg.reply(`❌ Error: ${e?.message || 'algo salió mal'}`);
    }
  },
};
