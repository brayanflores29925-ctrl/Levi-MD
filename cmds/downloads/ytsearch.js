import yts from '#lib/youtubeSearch'
import { getBuffer } from '#serialize'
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

export default {
  command: ['ytsearch', 'search', 'yts'],
  category: 'downloads',
  description: 'Buscar vídeos de YouTube con botones Video/Audio.',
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
        .slice(0, RESULTADOS)
        .map(resumirVideo)
    } catch (e) {
      return msg.reply(state('error', { detail: e?.message || 'la búsqueda no respondió' }))
    }
    if (!videos.length) return msg.reply(state('notfound', { what: consulta }))

    // 1 mensaje de lista para que no se pierda nada
    const lista = videos.map((v, i) => `*${i + 1}.* ${v.titulo}\n> ⴵ ${v.duracion} · ✿ ${v.vistas} vistas · ${v.subido}\n> ${v.url}`).join('\n\n')
    await msg.reply(`🔎 *${consulta}*\n\n${lista}\n\n_Apretá Video o Audio en cada tarjeta_ 👇\n${footer()}`)

    // 1 tarjeta por video, con botones DE VERDAD (mismo sistema que .ppt)
    // No carrusel, porque el carrusel no responde los botones en WhatsApp.
    for (let i = 0; i < videos.length; i++) {
      const v = videos[i]
      const texto = `🔎 *${i + 1}. ${v.titulo}*\n> ⴵ *${v.duracion}* · ✿ ${v.vistas} vistas\n> ❖ ${v.canal} · ${v.subido}`
      const botones = [
        { buttonId: `${usedPrefix}ytdlp ${v.url}`, buttonText: { displayText: '🎬 Video' }, type: 1 },
        { buttonId: `${usedPrefix}ytdlp ${v.url} audio`, buttonText: { displayText: '🎵 Audio' }, type: 1 },
        { buttonId: `${usedPrefix}play ${v.url}`, buttonText: { displayText: '▶️ Play' }, type: 1 },
      ]
      try {
        let img = null
        if (v.miniatura) { try { img = await getBuffer(v.miniatura) } catch {} }
        if (img) {
          await sock.sendMessage(msg.chat, { image: img, caption: texto, buttons: botones, headerType: 4 }, { quoted: msg.full || msg })
        } else {
          await sock.sendMessage(msg.chat, { text: texto, buttons: botones, headerType: 1 }, { quoted: msg.full || msg })
        }
      } catch (e) {
        await msg.reply(texto + `\n\nDescarga: ${usedPrefix}ytdlp ${v.url}`)
      }
    }
  },
}
