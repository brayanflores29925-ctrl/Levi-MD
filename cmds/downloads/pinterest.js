/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
import { sendAlbum } from '#lib/album'
import { createProgress, renderBar } from '#lib/progress'

const API = 'https://gus-api-sioo.onrender.com/v1/pinsearch'

function tiempoPin(ms) {
  const segundos = Math.max(0, Math.floor(ms / 1000))
  return `${Math.floor(segundos / 60)}m ${segundos % 60}s`
}

export default {
  command: ['pinterest', 'pin'],
  category: 'downloads',
  description: 'Buscar imágenes en Pinterest y enviarlas en álbum.',

  run: async ({ msg, sock, args }) => {
    const query = (Array.isArray(args) ? args.join(' ') : String(args || '')).trim()

    if (!query) {
      return msg.reply('《✧》 Escribe qué imagen deseas buscar.\n\nEjemplo: *.pin Japón Kioto Tokio*')
    }

    const inicio = Date.now()
    const prog = createProgress(sock, msg.chat, {
      quoted: msg,
      minGapMs: 1000
    })

    const actualizar = (titulo, pct, detalle = '') =>
      prog.update(
        `*${titulo}*\n${renderBar(pct, 9)}\n> ${detalle}\n> ⏱️ ${tiempoPin(Date.now() - inicio)}`
      )

    try {
      await prog.start(
        `*🔎 BUSCANDO EN PINTEREST*\n${renderBar(5, 9)}\n> ${query}\n> ⏱️ 0m 0s`
      )

      const url = new URL(API)
      url.searchParams.set('q', query)
      url.searchParams.set('limit', '5')

      const response = await fetch(url.toString(), {
        headers: { 'User-Agent': 'Mozilla/5.0' },
        signal: AbortSignal.timeout(60000)
      })

      const data = await response.json()

      if (!response.ok || !data?.status) {
        throw new Error(data?.error || `Error de Pinterest (${response.status})`)
      }

      const resultados = (data.result?.results || [])
        .filter(item => item?.image && /^https?:\/\//i.test(item.image))
        .slice(0, 5)

      if (!resultados.length) {
        await prog.finish(
          `*🔎 SIN RESULTADOS*\n${renderBar(100, 9)}\n> No encontré imágenes para: ${query}\n> ⏱️ ${tiempoPin(Date.now() - inicio)}`
        )
        return
      }

      await actualizar('📥 PREPARANDO IMÁGENES', 65, `${resultados.length} imágenes encontradas`)

      const items = resultados.map((item, index) => ({
        image: item.image,
        caption: index === 0
          ? `📌 *PINTEREST · LEVI BOT*\n\n🔎 Búsqueda: ${query}\n\n🖼️ ${item.title || 'Imagen de Pinterest'}\n👤 ${item.author || 'Autor desconocido'}`
          : `📌 ${item.title || 'Pinterest'}`
      }))

      await actualizar('📤 ENVIANDO ÁLBUM', 85, `${resultados.length} imágenes`)

      try {
        await sendAlbum(sock, msg.chat, items, { quoted: msg })
      } catch (error) {
        console.log('[PIN] Falló el álbum, enviando una imagen:', error?.message)
        await sock.sendMessage(
          msg.chat,
          {
            image: { url: resultados[0].image },
            caption: items[0].caption
          },
          { quoted: msg }
        )
      }

      await prog.finish(
        `*✅ BÚSQUEDA COMPLETADA*\n${renderBar(100, 9)}\n> 📌 Pinterest\n> 🖼️ ${resultados.length} imágenes enviadas\n> ⏱️ Tiempo total: ${tiempoPin(Date.now() - inicio)}`
      )

      await msg.react('✅').catch(() => {})
      return

    } catch (error) {
      console.error('[PIN] Error:', error?.stack || error)
      await prog.fail(error.message || 'No se pudo buscar en Pinterest.')
      await msg.react('❌').catch(() => {})
      return
    }
  }
}
