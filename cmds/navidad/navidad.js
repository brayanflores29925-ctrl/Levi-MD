import { sendNativeQuickReply } from "#lib/native-reply";
import { buildBottomSheet, buildMessageParams } from "#lib/native-params";

export default {
  command: ['navidad'],
  category: 'navidad',
  description: 'Menu navideno con botones.',
  run: async (sock, ctx) => {
    const prefix = ctx.prefix || ".";
    const texto = `🎄 *MENU NAVIDEÑO* 🎄\n\nElegi una opcion abajo 👇`;

    const botones = [
      { id: `${prefix}cuentanavidad`, texto: "🎄 Cuenta" },
      { id: `${prefix}villancico`, texto: "🎶 Villancico" },
      { id: `${prefix}chistenavidad`, texto: "😂 Chiste" },
      { id: `${prefix}frasenavidad`, texto: "✨ Frase" },
      { id: `${prefix}imagennavidad`, texto: "🖼️ Imagen" },
      { id: `${prefix}recetanavidad`, texto: "🍪 Receta" },
      { id: `${prefix}amigoinvisible`, texto: "🎁 Amigo Invisible" },
      { id: `${prefix}datonavidad`, texto: "📖 Dato" },
      { id: `${prefix}regalonavidad`, texto: "🎁 Regalo" },
    ];

    const params = buildMessageParams({ texto, botones, ctx, tituloBoton: "🎄 Ver opciones" });
    const bottomSheet = buildBottomSheet({ botones, ctx });

    try {
      await sendNativeQuickReply(sock, ctx.chatId, params, bottomSheet);
    } catch (e) {
      await sock.sendMessage(ctx.chatId, { text: texto + "\n\nUsa: .cuentanavidad .villancico .chistenavidad .frasenavidad .imagennavidad .recetanavidad .amigoinvisible .datonavidad .regalonavidad" }, { quoted: ctx.msg });
    }
  }
};
