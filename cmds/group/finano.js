/**
 * Levi-MD - Cuenta regresiva de Año Nuevo.
 * Actualiza el mismo mensaje mediante Baileys.
 */

function obtenerRelojes(sock) {
  if (!sock._leviFinAnoTimers) {
    sock._leviFinAnoTimers = new Map()
  }
  return sock._leviFinAnoTimers
}

function obtenerObjetivo() {
  const partes = new Intl.DateTimeFormat('en', {
    timeZone: 'America/Tegucigalpa',
    year: 'numeric'
  }).formatToParts(new Date())

  const year = Number(partes.find(p => p.type === 'year').value)

  return Date.UTC(year + 1, 0, 1, 6, 0, 0)
}

function crearTexto(restante, objetivo) {
  const dias = Math.floor(restante / 86400000)
  const horas = Math.floor((restante % 86400000) / 3600000)
  const minutos = Math.floor((restante % 3600000) / 60000)
  const segundos = Math.floor((restante % 60000) / 1000)

  const inicio = Date.UTC(new Date(objetivo).getUTCFullYear() - 1, 0, 1, 6, 0, 0)
  const progreso = Math.max(0, Math.min(100,
    ((Date.now() - inicio) / (objetivo - inicio)) * 100
  ))

  const bloques = Math.round(progreso / 5)
  const barra = '🟩'.repeat(bloques) + '⬜'.repeat(20 - bloques)

  return (
    `🎆 *LEVI BOT · CUENTA REGRESIVA* 🎆\n\n` +
    `🥳 ¡Se acerca el Año Nuevo!\n\n` +
    `📅 *RECIBIMOS EL ${new Date(objetivo).getUTCFullYear()}*\n\n` +
    `⏳ *FALTAN:*\n\n` +
    `📆 ${dias} días\n` +
    `🕐 ${horas} horas\n` +
    `⏰ ${minutos} minutos\n` +
    `⏱️ ${segundos} segundos\n\n` +
    `📊 *PROGRESO DEL AÑO*\n${barra}\n${progreso.toFixed(1)}%\n\n` +
    `🇭🇳 Hora de Honduras\n` +
    `🔄 Actualización automática cada hora.\n\n` +
    `🎉 ¡Prepárate para recibir un nuevo año!`
  )
}

function crearSaludo(objetivo) {
  const year = new Date(objetivo).getUTCFullYear()

  return (
    `🎆 *¡FELIZ AÑO NUEVO ${year}!* 🎆\n\n` +
    `🥳 ¡Gracias por compartir este año con Levi Bot!\n\n` +
    `✨ Que este nuevo año llegue lleno de alegría, ` +
    `salud, paz, éxitos y nuevas oportunidades.\n\n` +
    `🌟 ¡Les deseamos un próspero Año Nuevo!\n\n` +
    `🇭🇳 ¡Feliz ${year} para todos!`
  )
}

export default {
  command: ['finano'],
  category: 'group',
  description: 'Cuenta regresiva para Año Nuevo.',

  run: async ({ msg, sock }) => {
    const relojes = obtenerRelojes(sock)
    const chat = msg.chat

    if (relojes.has(chat)) {
      return msg.reply('⏳ Ya hay una cuenta regresiva activa en este chat.')
    }

    const objetivo = obtenerObjetivo()
    const inicial = objetivo - Date.now()

    if (inicial <= 0) {
      return msg.reply('🎉 ¡Feliz Año Nuevo!')
    }

    const mensaje = await sock.sendMessage(chat, {
      text: crearTexto(inicial, objetivo)
    })

    if (!mensaje?.key) {
      return msg.reply('❌ No pude iniciar la cuenta regresiva.')
    }

    const job = { timer: null, mensaje }
    relojes.set(chat, job)

    const detener = () => {
      if (job.timer) clearTimeout(job.timer)
      relojes.delete(chat)
    }

    const actualizar = async () => {
      try {
        const restante = objetivo - Date.now()

        if (restante <= 0) {
          await sock.sendMessage(chat, {
            text: crearSaludo(objetivo)
          })

          detener()
          return
        }

        await sock.sendMessage(chat, {
          text: crearTexto(restante, objetivo)
        })

        // Próxima actualización: una hora después,
        // o exactamente a medianoche si falta menos.
        const espera = Math.min(3600000 - (Date.now() % 3600000) + 1000, objetivo - Date.now())

        job.timer = setTimeout(actualizar, espera)
        job.timer.unref?.()

      } catch (error) {
        console.error(
          '[finano] No se pudo editar el mensaje:',
          error?.message || error
        )
        detener()
      }
    }

    job.timer = setTimeout(actualizar, Math.min(3600000 - (Date.now() % 3600000) + 1000, inicial))
    job.timer.unref?.()
  }
}
