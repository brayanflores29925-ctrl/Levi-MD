export default {
  command: ['s2'],
  category: 'stickers',
  description: 'Sticker con sonido, manda el video con .s2 o responde a un video/audio.',
  run: async ({ msg, usedPrefix }) => {
    try {
      // 1. Si mandaste el video CON el comando (video + caption .s2)
      // 2. Si respondiste a un video/audio con .s2
      let target = null;
      let donde = '';
      if (msg.quoted) { target = msg.quoted; donde = 'respondido'; }
      else if (msg.download) { target = msg; donde = 'propio'; }

      if (!target) return await msg.reply(`❌ Mandá un video/audio con *${usedPrefix}s2* o respondé a uno con *${usedPrefix}s2*\n\n2 formas:\n1️⃣ Mandás el video y le ponés de texto *.s2*\n2️⃣ Mantenés presionado el video > Responder > *.s2*`);

      const buf = await target.download().catch(() => null);
      if (!buf) return await msg.reply(`❌ No pude bajar ese video/audio (${donde}). Mandalo de nuevo.`);

      return await msg.reply({ sticker: buf });
    } catch (e) {
      return await msg.reply(`❌ Error: ${e?.message || 'algo salió mal'}`);
    }
  },
};
