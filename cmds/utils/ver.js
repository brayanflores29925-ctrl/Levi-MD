import { downloadContentFromMessage } from 'baileys';
export default {
  name: "ver",
  aliases: ["revelar"],
  category: "utility",
  description: "Revela fotos/videos de una sola vez",
  usage: ".ver",
  async handler(sock, ctx) {
    const ctxInfo = ctx.full?.message?.extendedTextMessage?.contextInfo;
    const quoted = ctxInfo?.quotedMessage;
    if (!quoted) return "❌ Responde a una foto/video de una sola vez con *.ver*";
    const inner = quoted.viewOnceMessage?.message || quoted.viewOnceMessageV2?.message || quoted;
    const isVideo = !!inner?.videoMessage;
    const media = inner?.imageMessage || inner?.videoMessage;
    if (!media) return "❌ Eso no es una foto/video de una sola vez. No lo abras antes de usar .ver";
    try {
      const wrapped = isVideo ? { videoMessage: media } : { imageMessage: media };
      const stream = await downloadContentFromMessage(wrapped, isVideo ? 'video' : 'image');
      let buf = Buffer.alloc(0);
      for await (const c of stream) buf = Buffer.concat([buf, c]);
      if (!buf.length) throw new Error("vacío");
      await sock.sendMessage(ctx.chatId, isVideo ? { video: buf, caption: "👁️ Revelado" } : { image: buf, caption: "👁️ Revelado" }, { quoted: ctx.full });
    } catch(e) { return "❌ No pude descargar ese archivo. Puede que ya haya expirado. No lo abras antes de usar .ver"; }
  }
};
