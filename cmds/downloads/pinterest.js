/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { sendAlbum } from '#lib/album'

const execFileAsync = promisify(execFile)

const PYTHON_SEARCH = `
import sys, json
from pinterest_downloader import Pinterest

query = sys.argv[1]
p = Pinterest(timeout=25)
r = p.search(query, page_size=10)

if not r.get("ok"):
    print(json.dumps({"ok": False, "error": str(r.get("error") or "Pinterest no devolvió resultados")}))
    raise SystemExit(0)

pins = []
seen = set()

for pin in r.get("pins") or []:
    if pin.get("media_type") != "image":
        continue

    images = pin.get("images") or {}
    media = images.get("orig") or images.get("736x") or images.get("474x") or {}
    url = media.get("url")

    if not isinstance(url, str) or not url.startswith("https://"):
        continue
    if url in seen:
        continue

    seen.add(url)
    pins.append({
        "url": url,
        "title": pin.get("title") or "",
        "author": (pin.get("author") or {}).get("username") or ""
    })

print(json.dumps({"ok": True, "pins": pins}, ensure_ascii=False))
`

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
      const { stdout } = await execFileAsync(
        'python',
        ['-c', PYTHON_SEARCH, query],
        { timeout: 40000, maxBuffer: 2 * 1024 * 1024 }
      )

      const result = JSON.parse(stdout.trim())
      if (!result.ok) {
        return msg.reply('《✧》 Pinterest no pudo completar la búsqueda. Inténtalo más tarde.')
      }

      const pins = (result.pins || []).filter(pin => validarUrl(pin.url)).slice(0, 10)
      if (!pins.length) {
        return msg.reply('《✧》 No encontré imágenes disponibles para esa búsqueda.')
      }

      const caption = `📌 *Pinterest*\n🔎 ${query}`
      const items = pins.map((pin, index) => ({
        image: pin.url,
        caption: index === 0 ? caption : ''
      }))

      if (items.length >= 2) {
        const album = await sendAlbum(sock, msg.chat, items, { quoted: msg })
        if (album.sent) return
      }

      for (const item of items) {
        await sock.sendMessage(
          msg.chat,
          { image: { url: item.image }, caption: item.caption || undefined },
          { quoted: msg }
        )
      }
    } catch (error) {
      console.error('[PIN] Error:', error?.message || error)
      return msg.reply(
        '《✧》 No se pudo buscar en Pinterest.\n' +
        '> Comprueba que `pinterest-downloader` esté instalado en el Python del bot.'
      )
    }
  }
}
