import { downloadContentFromMessage } from 'baileys';

export default {
  name: "ver",
  aliases: ["revelar"],
  category: "utils",
  description: "Revela fotos/videos de una sola vez sin abrir",
  usage: ".ver",
  async handler(sock, ctx) {
    const ctxInfo = ctx.full?.message?.extendedTextMessage?.contextInfo;
    const quoted = ctxInfo?.quotedMessage;
    if (!quoted) return "❌ Responde a una foto/video de una sola vez con *.ver*";
    const inner = quoted.viewOnceMessage?.message || quoted.viewOnceMessageV2?.message || quoted.viewOnceMessageV2Extension?.message || quoted;
    const mediaMsg = inner?.imageMessage || inner?.videoMessage;
    if (!mediaMsg) return "❌ Eso no es una foto/video de una sola vez. No lo abras antes de usar .ver";
    try {
      const stream = await downloadContentFromMessage(mediaMsg, mediaMsg.videoMessage ? 'video' : 'image');
      let buf = Buffer.alloc(0);
      for await (const c of stream) buf = Buffer.concat([buf, c]);
      if (!buf.length) throw new Error("vacío");
      const isVideo = !!inner.videoMessage;
      await sock.sendMessage(ctx.chatId, isVideo ? { video: buf, caption: "👁️ Revelado" } : { image: buf, caption: "👁️ Revelado" }, { quoted: ctx.full });
    } catch(e) {
      return "❌ No pude descargar ese archivo. Puede que ya haya expirado. No lo abras antes de usar .ver";
    }
  }
};
