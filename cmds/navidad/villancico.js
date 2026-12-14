/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
export default {
  command: ['villancico'], category: 'navidad', description: 'Letra de un villancico.',
  async run({ msg, args }) {
    const q = args.join(" ") || "Feliz Navidad";
    try {
      const r = await fetch(`https://lrclib.net/api/search?q=${encodeURIComponent(q)}`, { signal: AbortSignal.timeout(6000) });
      const data = await r.json();
      if (data?.length > 0 && data[0].plainLyrics) {
        const t = data[0];
        return msg.reply(`🎶 *${t.trackName} - ${t.artistName}* 🎶\n\n${t.plainLyrics.slice(0, 3000)}`);
      }
    } catch {}
    const locales = {
      "feliz navidad": "Feliz Navidad, próspero año y felicidad 🎶\nI wanna wish you a Merry Christmas...",
      "noche de paz": "Noche de paz, noche de amor...\nTodo duerme en derredor...",
    };
    const key = q.toLowerCase();
    return msg.reply(`🎶 *${q}* 🎶\n\n${locales[key] || "🎶 Noche de paz, noche de amor...\nFeliz Navidad, próspero año y felicidad... 🎄"}`);
  },
};
