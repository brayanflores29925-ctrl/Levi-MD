/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
import { menuAlquiler } from "./alquiler-lib.js";
export default {
  name: "alquilar", aliases: ["planes","rentar","precio"],
  category: "planes", description: "Ver planes de alquiler",
  async handler(sock, ctx){ return menuAlquiler(); }
};
