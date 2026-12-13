export default {
  command: ['navidad'],
  category: 'navidad',
  description: 'Menu navideno.',
  run: async ({ sock, msg, usedPrefix }) => {
    const pref = usedPrefix || ".";
    const chatId = msg?.key?.remoteJid;
    const texto = `🎄 *MENU NAVIDEÑO* 🎄\n\nEscribi uno:\n\n> ${pref}cuentanavidad\n> ${pref}villancico\n> ${pref}chistenavidad\n> ${pref}frasenavidad\n> ${pref}imagennavidad\n> ${pref}recetanavidad\n> ${pref}amigoinvisible\n> ${pref}datonavidad\n> ${pref}regalonavidad`;
    await sock.sendMessage(chatId, { text: texto }, { quoted: msg });
  }
};
