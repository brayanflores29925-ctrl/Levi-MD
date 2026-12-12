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
      const url = `https://www.bing.com/images/search?q=${encodeURIComponent(query + ' pinterest')}&form=HDRSC2`
      const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' } })
      const html = await res.text()
      const seen = new Set()
      const imgs = []
      for (const m of html.matchAll(/"murl":"(https:[^"]+\.(?:jpg|jpeg|png|webp)[^"]*)"/gi)) {
        let u = m[1].replace(/\\u0026/g, '&')
        if (seen.has(u)) continue
        seen.add(u)
        imgs.push(u)
        if (imgs.length >= 10) break
      }
      if (!imgs.length) return msg.reply('《✧》 No encontré imágenes para esa búsqueda.')
      const caption = `📌 *Pinterest*\n🔎 ${query}`
      const items = imgs.map((image, i) => ({ image, caption: i === 0 ? caption : '' }))
      if (items.length >= 2) {
        const album = await sendAlbum(sock, msg.chat, items, { quoted: msg })
        if (album?.sent) return
      }
      for (const item of items) {
        await sock.sendMessage(msg.chat, { image: { url: item.image }, caption: item.caption || undefined }, { quoted: msg })
      }
    } catch (e) {
      console.error('[PIN] Error:', e?.stack || e)
      return msg.reply('《✧》 No se pudo buscar. Inténtalo más tarde.')
    }
  }
}
