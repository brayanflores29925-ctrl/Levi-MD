/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
const DATOS = [
  "El arbol de Navidad mas grande del mundo esta en Gubbio, Italia, y mide mas de 650 metros.",
  "Santa Claus tiene mas de 1500 nombres en todo el mundo.",
  "La primera tarjeta navidena se envio en 1843 en Inglaterra.",
  "Los renos de Santa son 9: Rudolph es el de la nariz roja.",
];
export default {
  command: ['datonavidad'], category: 'navidad', description: 'Dato curioso navideno.',
  async run({ msg }) {
    const d = DATOS[Math.floor(Math.random() * DATOS.length)];
    return msg.reply("DATO CURIOSO NAVIDENO\n\n" + d);
  },
};
