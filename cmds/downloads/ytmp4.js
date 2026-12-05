import ytdlpCmd from './ytdlp.js'
export default {
  command: ['ytmp4', 'ytvideo', 'mp4'],
  category: 'downloads',
  description: 'Atajo de .ytdlp para video',
  run: async (ctx) => {
    const url = (ctx.text || ctx.args.join(' ')).trim().split(' ')[0]
    if (!url) return ctx.msg.reply('Usa: .ytmp4 <enlace>')
    return ytdlpCmd.run({ ...ctx, args: [url] })
  },
}
