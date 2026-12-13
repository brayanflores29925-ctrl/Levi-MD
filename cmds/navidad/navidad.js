import { sendNativeQuickReply } from "#lib/native-reply";
import { buildBottomSheet, buildMessageParams } from "#lib/native-params";
export default {
  command: ['navidad', 'menunavidad'], category: 'navidad', description: 'Menu navideno con botones.',
  async run({ msg, sock }) {
    const texto = "MENU NAVIDENO\n\nElegi una opcion abajo";
    const buttons = [
      { text: "Cuenta", id: "nav_cuenta" },
      { text: "Villancico", id: "nav_villancico" },
      { text: "Chiste", id: "nav_chiste" },
      { text: "Frase", id: "nav_frase" },
      { text: "Imagen", id: "nav_imagen" },
      { text: "Receta", id: "nav_receta" },
      { text: "Amigo Invisible", id: "nav_amigo" },
      { text: "Dato", id: "nav_dato" },
      { text: "Regalo", id: "nav_regalo" },
    ];
    try {
      const sheet = buildBottomSheet({ title: "NAVIDAD", body: texto, buttons });
      const params = buildMessageParams({ quoted: msg });
      await sock.sendMessage(msg.chat, { text: texto, ...sheet, ...params });
    } catch {
      await msg.reply(texto + "\n\nUsa: .cuenta .villancico .chistenavidad .frasenavidad .imagennavidad .recetanavidad .amigoinvisible .datonavidad .regalonavidad");
    }
  },
};
