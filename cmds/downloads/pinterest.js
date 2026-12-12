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
    return url.protocol === 'https:' &&
      (url.hostname === 'pinimg.com' || url.hostname.endsWith('.pinimg.com'))
  } catch {
    return false
  }
}

function extraerImagen(pin) {
  if (typeof pin === 'string') return pin
  return pin?.image ||
    pin?.imageUrl ||
    pin?.image_url ||
    pin?.images?.[0]?.url ||
    pin?.images?.[0] ||
    pin?.url ||
    ''
}

export default {
  command: ['pinterest', 'pin'],
  category: 'downloads',
  description: 'Buscar imágenes de Pinterest y enviarlas en álbum.',

  run: async ({ msg, sock, args }) => {
    const query = (Array.isArray(args) ? args.join(' ') : String(args || '')).trim()

    if (!query) {
      return msg.reply('《✧》 Escribe qué imagen deseas buscar.\n\nEjemplo: *.pin streewera*')
    }

    await msg.reply(`《✧》 Buscando en *Pinterest*...\n> ${query}`)

    try {
      const result = await pinterest.searchPins(query, { pageSize: 30 })
      const lista = Array.isArray(result)
        ? result
        : result?.results || result?.pins || result?.data?.results || []

      const pins = lista
        .map(pin => ({
          image: extraerImagen(pin),
          title: pin?.title || pin?.description || '', desc: pin?.description || ''
        }))
        .filter(pin => validarUrl(pin.image))
        .filter(pin => {
          const q = query.toLowerCase().split(' ').filter(w => w.length > 2)
          if (!q.length) return true
          const txt = (pin.title + ' ' + pin.desc).toLowerCase()
          return q.some(w => txt.includes(w))
        })
        .filter((pin, index, array) =>
          array.findIndex(item => item.image === pin.image) === index
        )
        .slice(0, 10)

      if (!pins.length) {
        console.error('[PIN] Respuesta sin imágenes válidas:', JSON.stringify(result).slice(0, 1500))
        return msg.reply('《✧》 Pinterest no devolvió imágenes válidas para esa búsqueda.')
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
        console.error('[PIN] Falló el álbum; se enviarán imágenes individuales:', album?.error)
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
