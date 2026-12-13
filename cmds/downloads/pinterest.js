/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
import { sendAlbum } from '#lib/album'

export default {
  command: ['pinterest', 'pin'],
  category: 'downloads',
  description: 'Buscar imágenes y enviarlas en álbum.',
  run: async ({ msg, sock, args }) => {
    const query = (Array.isArray(args) ? args.join(' ') : String(args || '')).trim()
    if (!query) return msg.reply('《✧》 Escribe qué imagen deseas buscar.\n\nEjemplo: *.pinterest Shakira*')
    await msg.reply(`《✧》 Buscando en *Pinterest*...\n> ${query}`)
    try {
      const tokenRes = await fetch(`https://duckduckgo.com/?q=${encodeURIComponent(query)}&iax=images&ia=images`, { headers: { 'User-Agent': 'Mozilla/5.0' } })
      const tokenHtml = await tokenRes.text()
      const vqd = tokenHtml.match(/vqd=["']([^"']+)["']/)?.[1] || tokenHtml.match(/vqd=([\d-]+)/)?.[1]
      if (!vqd) throw new Error('sin vqd')
      const api = `https://duckduckgo.com/i.js?l=wt-wt&o=json&q=${encodeURIComponent(query)}&vqd=${vqd}&f=,,,,,6`
      const j = await (await fetch(api, { headers: { 'User-Agent': 'Mozilla/5.0', Referer: 'https://duckduckgo.com/' } })).json()
      const imgs = [...new Set((j.results || []).map(r => r.image).filter(Boolean))].slice(0, 5)
      if (!imgs.length) return msg.reply('《✧》 No encontré imágenes para esa búsqueda.')
      const caption = `📌 *Pinterest*\n🔎 ${query}`
      const items = imgs.map((image, i) => ({ image, caption: i === 0 ? caption : '' }))
      // Intentar album UNA sola vez. Si no tira error, ya se envio, no reenviar.
      try {
        await sendAlbum(sock, msg.chat, items, { quoted: msg })
        return
      } catch (e) {
        console.log('[PIN] album fallo, mando 1 sola foto', e?.message)
      }
      // Fallback: solo 1 foto, no las 5 sueltas para no spamear
      await sock.sendMessage(msg.chat, { image: { url: items[0].image }, caption }, { quoted: msg })
    } catch (e) {
      console.error('[PIN] Error:', e?.stack || e)
      return msg.reply('《✧》 No se pudo buscar. Inténtalo más tarde.')
    }
  }
}
