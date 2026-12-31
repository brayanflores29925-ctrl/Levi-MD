import axios from "axios"
import { createProgress, renderBar } from "#lib/progress"
import { sendAlbum } from "#lib/album"

const API = "https://gus-api-sioo.onrender.com/v1/ttsearch"

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))

function formatNumber(n) {
  return Number(n || 0).toLocaleString("es-HN")
}

function formatDuration(seconds) {
  seconds = Number(seconds || 0)
  const min = Math.floor(seconds / 60)
  const sec = seconds % 60
  return `${min}:${String(sec).padStart(2, "0")}`
}

export default {
  name: "ttsearch",
  command: ["ttsearch", "tiktoksearch"],
  category: "downloads",
  description: "Buscar y descargar videos de TikTok por nombre.",

  run: async ({ msg, sock, args }) => {
    const query = args.join(" ").trim()

    if (!query) {
      return msg.reply(
        "✿ Escribe el nombre del video que deseas buscar.\n\n" +
        "Ejemplo: .ttsearch Shakira"
      )
    }

    const prog = createProgress(sock, msg.chat, {
      quoted: msg,
      minGapMs: 1000
    })

    let timer

    try {
      let porcentaje = 10

      prog.start(
        `⏳ BUSCANDO EN TIKTOK\n\n` +
        `${renderBar(porcentaje, 9)}\n` +
        `▸ Consulta: ${query}\n` +
        `▸ Estado: Conectando con TikTok...`
      )

      // Indicador animado mientras responde la API.
      timer = setInterval(() => {
        porcentaje = porcentaje >= 90 ? 10 : porcentaje + 10

        prog.update(
          `⏳ BUSCANDO EN TIKTOK\n\n` +
          `${renderBar(porcentaje, 9)}\n` +
          `▸ Consulta: ${query}\n` +
          `▸ Estado: Buscando videos...`
        )
      }, 1100)

      const response = await axios.get(API, {
        params: { q: query },
        timeout: 60000
      })

      clearInterval(timer)
      timer = null

      const json = response.data

      if (!json?.status) {
        throw new Error(json?.error || "La API no encontró resultados.")
      }

      const results = json?.result?.results || []

      if (!Array.isArray(results) || !results.length) {
        prog.fail("❌ No se encontraron videos para: " + query)
        return
      }

      const videos = results
        .filter(item => item.video_url)
        .slice(0, 5)

      if (!videos.length) {
        prog.fail("❌ No se encontraron enlaces de video.")
        return
      }

      prog.update(
        `✅ RESULTADOS ENCONTRADOS\n\n` +
        `${renderBar(90, 9)}\n` +
        `▸ Búsqueda: ${query}\n` +
        `▸ Videos: ${videos.length}\n` +
        `▸ Estado: Preparando álbum...`
      )

      const medias = videos.map(item => ({
        video: item.video_url,
        caption:
          `ㅤ۟∩　ׅ　★ ໌　ׅ　🎵 TIKTOK SEARCH\n\n` +
          `𖣣ֶㅤ֯⌗ ✿ ⬭ Título: ${item.title || "Sin título"}\n` +
          `𖣣ֶㅤ֯⌗ ★ ⬭ Autor: ${item.author_name || item.author || "Desconocido"}\n` +
          `𖣣ֶㅤ֯⌗ ❖ ⬭ Duración: ${formatDuration(item.duration)}\n` +
          `𖣣ֶㅤ֯⌗ ♡ ⬭ Likes: ${formatNumber(item.diggs)}\n` +
          `𖣣ֶㅤ֯⌗ ❒ ⬭ Vistas: ${formatNumber(item.plays)}\n` +
          `𖣣ֶㅤ֯⌗ ☄︎ ⬭ Enlace: ${item.url || "No disponible"}`
      }))

      const album = await sendAlbum(sock, msg.chat, medias, {
        quoted: msg.full || msg
      })

      if (!album?.sent) {
        throw new Error(
          "No se pudo enviar el álbum: " +
          (album?.error?.message || album?.error || "Error desconocido")
        )
      }

      prog.finish(
        `✅ BÚSQUEDA COMPLETADA\n\n` +
        `${renderBar(100, 9)}\n` +
        `▸ Consulta: ${query}\n` +
        `▸ Videos enviados: ${medias.length}\n` +
        `▸ Estado: Completado`
      )

    } catch (error) {
      if (timer) clearInterval(timer)

      console.error("[TTSEARCH]", error)

      prog.fail(
        `❌ ERROR EN LA BÚSQUEDA\n\n` +
        `${error.message || "No se pudo completar la búsqueda."}`
      )
    }
  }
}
