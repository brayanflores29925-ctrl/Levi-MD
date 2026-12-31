/**
 * Levi-MD - Cuenta regresiva de Año Nuevo.
 * Actualiza el mismo mensaje mediante Baileys.
 */

function obtenerRelojes(sock) {
  if (!sock._leviFinAnoTimers) {
    sock._leviFinAnoTimers = new Map();
  }
  return sock._leviFinAnoTimers;
}

function obtenerObjetivo() {
  const partes = new Intl.DateTimeFormat('en', {
    timeZone: 'America/Tegucigalpa',
    year: 'numeric'
  }).formatToParts(new Date());

  const year = Number(partes.find(p => p.type === 'year').value);

  // Medianoche en Honduras: UTC-6.
  return Date.UTC(year + 1, 0, 1, 6, 0, 0);
}

function crearTexto(restante, objetivo) {
  const dias = Math.floor(restante / 86400000);
  const horas = Math.floor((restante % 86400000) / 3600000);
  const minutos = Math.floor((restante % 3600000) / 60000);
  const segundos = Math.floor((restante % 60000) / 1000);

  const inicio = objetivo - 86400000;
  const progreso = Math.max(0, Math.min(100,
    ((Date.now() - inicio) / 86400000) * 100
  ));
  const bloques = Math.round(progreso / 5);
  const barra = '🟩'.repeat(bloques) + '⬜'.repeat(20 - bloques);

  return (
    `🎆 *LEVI BOT · CUENTA REGRESIVA* 🎆\n\n` +
    `🥳 ¡Se acerca el Año Nuevo!\n\n` +
    `📅 *RECIBIMOS EL ${new Date(obtenerObjetivo()).getUTCFullYear()}*\n\n` +
    `⏳ *FALTAN:*\n\n` +
    `📆 ${dias} días\n` +
    `🕐 ${horas} horas\n` +
    `⏰ ${minutos} minutos\n` +
    `⏱️ ${segundos} segundos\n\n` +
    `📊 *PROGRESO DEL AÑO*\n${barra}\n${progreso.toFixed(1)}%\n\n` +
    `🇭🇳 Hora de Honduras\n` +
    `🔄 Actualización automática cada minuto.\n\n` +
    `🎉 ¡Prepárate para recibir un nuevo año!`
  );
}

export default {
  command: ['finano'],
  category: 'group',
  description: 'Cuenta regresiva para Año Nuevo.',

  run: async ({ msg, sock }) => {
    const relojes = obtenerRelojes(sock);
    const chat = msg.chat;

    if (relojes.has(chat)) {
      return msg.reply('⏳ Ya hay una cuenta regresiva activa en este chat.');
    }

    const objetivo = obtenerObjetivo();
    const inicial = objetivo - Date.now();

    if (inicial <= 0) {
      return msg.reply('🎉 ¡Feliz Año Nuevo!');
    }

    const mensaje = await sock.sendMessage(chat, {
      text: crearTexto(inicial, objetivo)
    });

    if (!mensaje?.key) {
      return msg.reply('❌ No pude iniciar la cuenta regresiva.');
    }

    const job = { timer: null, mensaje };
    relojes.set(chat, job);

    const detener = () => {
      if (job.timer) clearInterval(job.timer);
      relojes.delete(chat);
    };

    job.timer = setInterval(async () => {
      try {
        const restante = objetivo - Date.now();

        const texto = restante <= 0
          ? `🎆 *¡FELIZ AÑO NUEVO ${new Date(objetivo).getUTCFullYear()}!* 🎆\n\n` +
            `🥳 ¡Gracias por compartir este año con Levi Bot!\n` +
            `🇭🇳 ¡Que tengan un excelente año nuevo!`
          : crearTexto(restante, objetivo);

        await sock.sendMessage(chat, {
          text: texto,
          edit: mensaje.key
        });

        if (restante <= 0) detener();

      } catch (error) {
        console.error('[finano] No se pudo editar el mensaje:', error?.message || error);
        detener();
      }
    }, 60_000);

    job.timer.unref?.();
  }
};
