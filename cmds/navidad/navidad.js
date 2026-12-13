import { sendNativeQuickReply } from "#lib/native-reply";
import { buildBottomSheet, buildMessageParams } from "#lib/native-params";

export default {
  command: ['navidad'],
  category: 'navidad',
  description: 'Menu navideno con botones.',
  run: async ({ sock, msg, usedPrefix, text }) => {
    const pref = usedPrefix || ".";
    const chatId = msg?.key?.remoteJid || msg?.chat;
    const texto = `🎄 *MENU NAVIDEÑO* 🎄\n\nElegi una opcion abajo 👇`;

    const botones = [
      { id: `${pref}cuentanavidad`, texto: "🎄 Cuenta" },
      { id: `${pref}villancico`, texto: "🎶 Villancico" },
      { id: `${pref}chistenavidad`, texto: "😂 Chiste" },
      { id: `${pref}frasenavidad`, texto: "✨ Frase" },
      { id: `${pref}imagennavidad`, texto: "🖼️ Imagen" },
      { id: `${pref}recetanavidad`, texto: "🍪 Receta" },
      { id: `${pref}amigoinvisible`, texto: "🎁 Amigo Invisible" },
      { id: `${pref}datonavidad`, texto: "📖 Dato" },
      { id: `${pref}regalonavidad`, texto: "🎁 Regalo" },
    ];

    const ctx = { sock, msg, chatId, prefix: pref, usedPrefix: pref, text };

    try {
      const params = buildMessageParams({ texto, botones, ctx, tituloBoton: "🎄 Ver opciones" });
      const bottomSheet = buildBottomSheet({ botones, ctx });
      await sendNativeQuickReply(sock, chatId, params, bottomSheet);
    } catch (e) {
      await sock.sendMessage(chatId, { text: texto + "\n\nUsa: .cuentanavidad .villancico .chistenavidad .frasenavidad .imagennavidad .recetanavidad .amigoinvisible .datonavidad .regalonavidad" }, { quoted: msg });
    }
  }
};
