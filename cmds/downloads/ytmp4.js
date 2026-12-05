import { descargarVideoApis } from '#lib/play-fuentes'
import { state, footer } from '#lib/theme'
export default {
  command: ['ytmp4', 'ytvideo', 'mp4'],
  category: 'downloads',
  description: 'Descargar video MP4 con el mismo sistema de .play',
  run: async ({ msg, sock, args, text }) => {
    const url = (text || args.join(' ')).trim()
    if (!url) return msg.reply(state('usage', { usage: '.ytmp4 <enlace de YouTube>', example: '.ytmp4 https://youtu.be/N8NcQzMQN_U' }))
    await msg.reply(`*Descargando video...*`)
    try {
      const { buffer, calidad } = await descargarVideoApis(url)
      await sock.sendMessage(msg.chat, { video: buffer, mimetype: 'video/mp4', fileName: `video-${Date.now()}.mp4`, caption: `✅ *Listo* · ${calidad}\n${footer()}` }, { quoted: msg.full || msg })
    } catch (e) {
      return msg.reply(state('error', { detail: e?.message || 'No se pudo obtener el video' }))
    }
  },
}
