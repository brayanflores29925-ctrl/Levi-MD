/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
export default {
  command: ['imagennavidad'], category: 'navidad', description: 'Imagen navidena aleatoria.',
  async run({ msg, sock }) {
    const imgs = [
      "https://images.unsplash.com/photo-1512389142860-9c449e58a543?w=800",
      "https://images.unsplash.com/photo-1544277519-9b2d9e0b3b1f?w=800",
      "https://images.unsplash.com/photo-1482517967863-00e15c9b44be?w=800",
    ];
    const url = imgs[Math.floor(Math.random() * imgs.length)];
    try {
      await sock.sendMessage(msg.chat, { image: { url }, caption: "Imagen Navidena" }, { quoted: msg });
    } catch {
      return msg.reply("Feliz Navidad!");
    }
  },
};
