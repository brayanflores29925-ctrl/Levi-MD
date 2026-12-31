import axios from "axios"

const API = "https://gus-api-sioo.onrender.com/v1/ttsearch"

export default {
  name: "ttsearch",
  description: "Buscar y descargar videos de TikTok por nombre.",
  command: ["ttsearch", "tiktoksearch"],
  category: "downloads",
  run: async ({ msg, sock, args }) => {
    const query = args.join(" ").trim()

    if (!query) {
      return msg.reply(
        "✿ Escribe el nombre del video que quieres buscar.\n\n" +
        "Ejemplo: .ttsearch Shakira"
      )
    }

    try {
      await msg.reply("🔎 Buscando videos de TikTok...")

      const response = await axios.get(API, {
        params: { q: query },
        timeout: 60000
      })

      const json = response.data

      if (!json?.status) {
        return msg.reply(
          "❌ La búsqueda no está disponible.\n" +
          "La API puede estar en mantenimiento.\n\n" +
          `Información: ${json?.error || "Sin resultados"}`
        )
      }

      const results =
        json.result ||
        json.results ||
        json.data?.result ||
        json.data?.results ||
        []

      if (!Array.isArray(results) || !results.length) {
        return msg.reply("❌ No se encontraron videos.")
      }

      const medias = results.slice(0, 5)
        .map(item => {
          const author = item.author || {}
          const id = item.id || item.aweme_id
          const url = item.dl ||
            item.play ||
            item.play_url ||
            item.video_url ||
            item.download

          return {
            url,
            caption:
              `🎵 TIKTOK SEARCH\n\n` +
              `✿ Título: ${item.title || item.desc || "Sin título"}\n` +
              `👤 Autor: ${author.nickname || author.unique_id || item.author_name || "Desconocido"}\n` +
              `❤️ Likes: ${item.stats?.likes ?? item.digg_count ?? 0}\n` +
              `▶️ Vistas: ${item.stats?.views ?? item.play_count ?? 0}\n` +
              `🔗 https://www.tiktok.com/@${author.unique_id || "unknown"}/video/${id || ""}`
          }
        })
        .filter(item => item.url)

      if (!medias.length) {
        return msg.reply(
          "⚠️ La API encontró información, pero no devolvió enlaces de video descargables."
        )
      }

      await sock.sendAlbumMessage(
        msg.chat,
        medias.map(item => ({
          type: "video",
          data: { url: item.url },
          caption: item.caption
        })),
        { quoted: msg }
      )

    } catch (error) {
      console.error("[TTSEARCH]", error?.message || error)

      await msg.reply(
        "❌ Error al buscar videos.\n" +
        "Comprueba si la API está disponible e inténtalo más tarde."
      )
    }
  }
}
