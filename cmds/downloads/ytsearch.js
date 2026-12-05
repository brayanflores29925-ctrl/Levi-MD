import yts from '#lib/youtubeSearch'
import { getBuffer } from '#serialize'
import { buildTarjeta, prepararImagen, sendCarousel, MAX_TARJETAS } from '#lib/carousel'
import { state, footer } from '#lib/theme'

export const RESULTADOS = 5

export function resumirVideo(v = {}) {
  return {
    titulo: String(v.title || 'Sin título').slice(0, 60),
    canal: String(v.author?.name || v.author || '—').slice(0, 30),
    duracion: v.timestamp || '—',
    vistas: typeof v.views === 'number' ? v.views.toLocaleString('es-MX') : String(v.views || '—'),
    subido: v.ago || '—',
    url: v.url || '',
    miniatura: v.thumbnail || v.image || '',
  }
}

export function renderLista(videos = [], prefijo = '.') {
  const filas = videos.map((v, i) =>
    `*${i + 1}.* ${v.titulo}\n> ⴵ ${v.duracion} · ✿ ${v.vistas} vistas · ${v.subido}\n> ${v.url}`)
  return `🔎 *Resultados de YouTube*\n\n${filas.join('\n\n')}\n\n_Descarga con_ \`${prefijo}ytdlp <enlace>\`\n${footer()}`
}

export default {
  command: ['ytsearch', 'search', 'yts'],
  category: 'downloads',
  description: 'Buscar vídeos de YouTube (carrusel de resultados).',
  run: async ({ msg, sock, args, usedPrefix, command, text }) => {
    const consulta = (text || (args || []).join(' ')).trim()
    if (!consulta) {
      return msg.reply(state('usage', {
        usage: `${usedPrefix}${command} <lo que buscas>`,
        example: `${usedPrefix}${command} feliz cumpleaños`,
      }))
    }

    let videos = []
    try {
      const res = await yts(consulta)
      videos = (res?.all || [])
        .filter(v => v.type === 'video')
        .slice(0, Math.min(RESULTADOS, MAX_TARJETAS))
        .map(resumirVideo)
    } catch (e) {
      return msg.reply(state('error', { detail: e?.message || 'la búsqueda no respondió' }))
    }
    if (!videos.length) {
      return msg.reply(state('notfound', { what: consulta, hint: 'Prueba con otras palabras.' }))
    }

    const respaldo = renderLista(videos, usedPrefix)

    const imagenes = await Promise.all(videos.map(async (v) => {
      if (!v.miniatura) return null
      try {
        const buf = await getBuffer(v.miniatura)
        return await prepararImagen(sock, buf)
      } catch { return null }
    }))

    // MISMO SISTEMA QUE .play / .ytdlp - el que sí funciona
    // Antes apuntaba a .ytmp4 / .ytmp3 que NO existían, por eso no respondía
    const tarjetas = videos.map((v, i) => buildTarjeta({
      titulo: v.titulo,
      cuerpo: `ⴵ *${v.duracion}*  ·  ✿ ${v.vistas} vistas\n❖ ${v.canal}  ·  ${v.subido}`,
      pie: `${i + 1} de ${videos.length}`,
      imagen: imagenes[i],
      botones: [
        { texto: '🎬 Video', id: `${usedPrefix}ytdlp ${v.url}` },
        { texto: '🎵 Audio', id: `${usedPrefix}ytdlp ${v.url} audio` },
        { texto: '▶️ Ver en YouTube', url: v.url },
      ],
    }))

    const r = await sendCarousel(sock, msg.chat, {
      texto: `🔎 *${consulta}*\n> ${videos.length} resultados · pásalos con el dedo`,
      pie: footer(),
      tarjetas,
      quoted: msg.full || msg,
      respaldo,
    })

    if (!r.sent) await msg.reply(respaldo)
  },
}
