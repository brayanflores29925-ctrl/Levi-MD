/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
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
