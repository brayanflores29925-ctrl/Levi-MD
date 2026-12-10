/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { createPinto } from '@traceryn/pinto'
import { sendAlbum } from '#lib/album'

const pinterest = createPinto()

function validarUrl(value) {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && url.hostname.endsWith('pinimg.com')
  } catch {
    return false
  }
}

export default {
  command: ['pinterest', 'pin'],
  category: 'downloads',
  description: 'Buscar imágenes de Pinterest y enviarlas en álbum.',
  run: async ({ msg, sock, args }) => {
    const query = args.join(' ').trim()

    if (!query) {
      return msg.reply('《✧》 Escribe qué imagen deseas buscar.\n\nEjemplo: *.pin streewera*')
    }

    await msg.reply(`《✧》 Buscando en *Pinterest*...\n> ${query}`)

    try {
      const result = await pinterest.searchPins(query, { pageSize: 10 })

      const pins = (result?.results || [])
        .filter(pin => validarUrl(pin?.image))
        .filter((pin, index, array) =>
          array.findIndex(item => item.image === pin.image) === index
        )
        .slice(0, 10)

      if (!pins.length) {
        return msg.reply('《✧》 No encontré imágenes disponibles para esa búsqueda.')
      }

      const caption = `📌 *Pinterest*\n🔎 ${query}`

      const items = pins.map((pin, index) => ({
        image: pin.image,
        caption: index === 0
          ? `${caption}${pin.title ? `\n\n${pin.title}` : ''}`
          : ''
      }))

      if (items.length >= 2) {
        const album = await sendAlbum(sock, msg.chat, items, { quoted: msg })
        if (album?.sent) return
      }

      for (const item of items) {
        await sock.sendMessage(
          msg.chat,
          { image: { url: item.image }, caption: item.caption || undefined },
          { quoted: msg }
        )
      }
    } catch (error) {
      console.error('[PIN] Error:', error?.stack || error)
      return msg.reply(
        '《✧》 No se pudo buscar en Pinterest.\n' +
        '> El servicio puede estar temporalmente ocupado. Inténtalo más tarde.'
      )
    }
  }
}
