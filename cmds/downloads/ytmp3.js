import ytdlpCmd from './ytdlp.js'
export default {
  command: ['ytmp3', 'ytaudio', 'mp3'],
  category: 'downloads',
  description: 'Atajo de .ytdlp para audio',
  run: async (ctx) => {
    const url = (ctx.text || ctx.args.join(' ')).trim().split(' ')[0]
    if (!url) return ctx.msg.reply('Usa: .ytmp3 <enlace>')
    return ytdlpCmd.run({ ...ctx, args: [url, 'audio'] })
  },
}
