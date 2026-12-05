import { obtenerAudioProcesado } from '#lib/play-fuentes'
import { state, footer } from '#lib/theme'
export default {
  command: ['ytmp3', 'ytaudio', 'mp3'],
  category: 'downloads',
  description: 'Descargar audio MP3 con el mismo sistema de .play',
  run: async ({ msg, sock, args, text }) => {
    const url = (text || args.join(' ')).trim()
    if (!url) return msg.reply(state('usage', { usage: '.ytmp3 <enlace de YouTube>', example: '.ytmp3 https://youtu.be/N8NcQzMQN_U' }))
    await msg.reply(`*Descargando audio...*`)
    try {
      const job = { url, titulo: 'Audio YouTube', query: url }
      const { buffer } = await obtenerAudioProcesado(job)
      await sock.sendMessage(msg.chat, { audio: buffer, mimetype: 'audio/mpeg', fileName: `audio-${Date.now()}.mp3`, caption: `✅ *Listo*\n${footer()}` }, { quoted: msg.full || msg })
    } catch (e) {
      return msg.reply(state('error', { detail: e?.message || 'No se pudo obtener el audio' }))
    }
  },
}
