import {
  getVideoInfo,
  getVideoId,
  descargarVideoApis,
  prepararYtdlp,
  sanitizeFilename,
  esMp4Valido,
} from "#lib/play-fuentes";

export default {
  name: "play2",
  aliases: ["mp4", "playvideo", "ytvideo", "ytmp4", "video"],
  category: "downloads",
  description: "Busca y descarga videos de YouTube en MP4 📹",
  usage: ".play2 <canción>",
  cooldown: 15,

  async handler(sock, ctx) {
    if (!ctx.arg) return "Uso: .play2 <nombre>";

    const q = ctx.arg.trim().replace(/^(play2|sp|spotify|spot)\s+/i, "").trim();
    if (!q) return "Uso: .play2 <nombre>";

    try {
      await sock.sendMessage(
        ctx.chatId,
        { text: `⏳ *Buscando y descargando video...*\n_${q}_` },
        { quoted: ctx.full }
      );

      await prepararYtdlp();

      const videoId = getVideoId(q);
      const info = await getVideoInfo(q, videoId);

      if (!info) {
        throw new Error("No se encontró el video. Prueba con otro nombre.");
      }

      const url = info.url || (info.videoId ? `https://youtu.be/${info.videoId}` : "");
      if (!url) throw new Error("No se pudo obtener el enlace del video.");

      const resultado = await descargarVideoApis(url);
      const buffer = resultado?.buffer;

      if (!buffer?.length) throw new Error("La descarga no devolvió un video válido.");
      if (buffer.length > 100 * 1024 * 1024) {
        throw new Error("Video supera el límite de 100 MB.");
      }

      const titulo = sanitizeFilename(info.title || q).slice(0, 80) || "video";
      const comoDocumento = !esMp4Valido(buffer);

      await sock.sendMessage(
        ctx.chatId,
        {
          [comoDocumento ? "document" : "video"]: buffer,
          mimetype: "video/mp4",
          fileName: `${titulo}.mp4`,
          caption: `🎬 *${info.title || q}*\n${resultado.calidad ? `📺 Calidad: ${resultado.calidad}` : ""}`,
        },
        { quoted: ctx.full }
      );
    } catch (e) {
      return "❌ Error al descargar video: " + String(e?.message || e).slice(0, 300);
    }
  },
};
