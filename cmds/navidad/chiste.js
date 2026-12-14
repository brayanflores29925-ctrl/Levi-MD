/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
const CHISTES = [
  "¿Qué le dice un muñeco de nieve a otro? ¿Hueles a zanahoria? 🥕",
  "¿Por qué Santa es tan bueno en karate? Porque tiene cinturón negro 🎅",
  "¿Qué hace un reno en la playa? Tomando el sol con su nariz roja 🦌☀️",
  "Mamá, ¿por qué los Reyes Magos son 3? Para que no se peleen por los regalos 👑",
  "¿Cuál es el animal más navideño? El reno, porque siempre está en... reno-vación 😂",
];
export default {
  command: ['chistenavidad'], category: 'navidad', description: 'Chiste navideño.',
  async run({ msg }) {
    try {
      const r = await fetch("https://v2.jokeapi.dev/joke/Christmas?type=single", { signal: AbortSignal.timeout(6000) });
      const d = await r.json();
      if (d.joke) return msg.reply(`😂 *CHISTE NAVIDEÑO*\n\n${d.joke}`);
    } catch {}
    return msg.reply(`😂 *CHISTE NAVIDEÑO*\n\n${CHISTES[Math.floor(Math.random()*CHISTES.length)]}`);
  },
};
