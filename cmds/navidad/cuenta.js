/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
export default {
  command: ['cuentanavidad'], category: 'navidad', description: 'Cuenta regresiva para Navidad.',
  async run({ msg }) {
    const hoy = new Date();
    let navidad = new Date(hoy.getFullYear(), 11, 25);
    if (hoy > navidad) navidad.setFullYear(hoy.getFullYear() + 1);
    const dias = Math.ceil((navidad - hoy) / (1000*60*60*24));
    return msg.reply(`🎄 *CUENTA REGRESIVA* 🎄\n\nFaltan *${dias} días* para Navidad 🎅\n_¡Ve preparando los adornos! 🎁_`);
  },
};
