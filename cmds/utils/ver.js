import { downloadContentFromMessage, downloadMediaMessage } from 'baileys';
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
    const inner = quoted.viewOnceMessage?.message || quoted.viewOnceMessageV2?.message || quoted.viewOnceMessageV2Extension?.message || quoted;
    const isVideo = !!inner?.videoMessage;
    const media = inner?.imageMessage || inner?.videoMessage;
    if (!media) return "❌ No es viewOnce. Keys: " + Object.keys(quoted).join(",") + " | inner: " + Object.keys(inner||{}).join(",");
    try {
      // Intento 1: con el mensaje completo citado (con key) que es como Baileys lo espera
      const fakeMsg = { key: { remoteJid: ctx.chatId, id: ctxInfo?.stanzaId, participant: ctxInfo?.participant, fromMe: false }, message: quoted };
      let buf = null;
      try { buf = await downloadMediaMessage(fakeMsg, 'buffer', {}, { logger: console }); } catch(e1) { console.log("[ver] downloadMediaMessage fallo:", e1?.message); }
      if (!buf || !buf.length) {
        const wrapped = isVideo ? { videoMessage: media } : { imageMessage: media };
        const stream = await downloadContentFromMessage(wrapped, isVideo ? 'video' : 'image');
        buf = Buffer.alloc(0);
        for await (const c of stream) buf = Buffer.concat([buf, c]);
      }
      if (!buf?.length) throw new Error("buffer vacío");
      await sock.sendMessage(ctx.chatId, isVideo ? { video: buf, caption: "👁️ Revelado" } : { image: buf, caption: "👁️ Revelado" }, { quoted: ctx.full });
    } catch(e) { return "❌ Error real: " + (e?.message || e) + " | stack: " + String(e?.stack||"").slice(0,300); }
  }
};
