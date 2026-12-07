/**
 * Levi-MD - base Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
// ═══════════════════════════════════════════════════════════════════
//  attp.js — Stickers de texto animados (attp, attp2, attp3)
//
//  El ffmpeg que trae Levi NO incluye el filtro `drawtext` (comprobado:
//  «No such filter: drawtext»). En vez de copiar la receta que descarga
//  Roboto y concatena texto dentro de un filtro, aquí se dibuja cada
//  fotograma como SVG con `sharp` (librsvg usa las fuentes del equipo)
//  y node-webpmux/libwebp codifica el WebP animado. Sin red, sin inyectar
//  texto en una línea de comandos y sin dependencias nuevas.
//
//  Variantes:
//    attp  → texto blanco centrado, fondo negro;
//    attp2 → texto blanco con desplazamiento suave;
//    attp3 → texto que cambia de color.
// ═══════════════════════════════════════════════════════════════════

import { getSharp, getWebpMux } from "../lib/lite-mode.js";

export const VARIANTES = ["attp", "attp2", "attp3"];
export const LADO = 512;
export const MAX_TEXTO = 180;
export const FPS = 15;
export const DURACION_S = 2;

const FAMILIA = "DejaVu Sans, Noto Sans, Noto Sans CJK SC, sans-serif";

export function limpiarTextoAttp(texto) {
  const limpio = String(texto || "").replace(/\s+/g, " ").trim();
  if (!limpio) throw new Error("Escribe el texto del sticker.");
  return limpio.slice(0, MAX_TEXTO);
}

export function escaparXml(texto) {
  return String(texto)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/** Reparte el texto en líneas que quepan en el lienzo. */
export function partirLineas(texto, maxCaracteres = 16) {
  const palabras = String(texto).split(" ");
  const lineas = [];
  let actual = "";
  for (const palabra of palabras) {
    const trozos = palabra.length > maxCaracteres
      ? palabra.match(new RegExp(`.{1,${maxCaracteres}}`, "g"))
      : [palabra];
    for (const trozo of trozos) {
      if (!actual) actual = trozo;
      else if ((actual + " " + trozo).length <= maxCaracteres) actual += " " + trozo;
      else { lineas.push(actual); actual = trozo; }
    }
  }
  if (actual) lineas.push(actual);
  return lineas.slice(0, 6);
}

/** SVG de un fotograma; `relleno` es el color del texto. */
export function svgFotograma(texto, { variante = "attp", frame = 0, frames = FPS * DURACION_S } = {}) {
  const lineas = partirLineas(texto);
  const tam = lineas.length > 3 ? 46 : 58;
  const altoLinea = tam * 1.25;
  const altoTotal = lineas.length * altoLinea;
  const baseY = (LADO - altoTotal) / 2 + tam;
  let dx = 0;
  let dy = 0;
  let relleno = "#ffffff";
  if (variante === "attp2") {
    const fase = (2 * Math.PI * frame) / frames;
    dx = Math.round(26 * Math.sin(fase));
    dy = Math.round(16 * Math.cos(fase));
  } else if (variante === "attp3") {
    relleno = `hsl(${Math.round((frame * 360) / frames) % 360}, 90%, 72%)`;
  }
  const cuerpo = lineas
    .map(
      (linea, i) =>
        `<text x="${LADO / 2 + dx}" y="${Math.round(baseY + i * altoLinea + dy)}" ` +
        `font-family="${FAMILIA}" font-size="${tam}" font-weight="700" ` +
        `fill="${relleno}" text-anchor="middle" ` +
        `stroke="#000000" stroke-width="3" paint-order="stroke">${escaparXml(linea)}</text>`,
    )
    .join("");
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${LADO}" height="${LADO}">` +
      `<rect width="100%" height="100%" fill="#000000"/>${cuerpo}</svg>`,
  );
}

/**
 * Genera un WebP animado con el texto. `renderizador` es inyectable para
 * pruebas; la codificación usa libwebp mediante node-webpmux.
 */
export async function generarAttp(texto, {
  variante = "attp",
  renderizador = async (svg) => (await getSharp())(svg).webp({ quality: 80 }).toBuffer(),
  frames = FPS * DURACION_S,
} = {}) {
  const cual = VARIANTES.includes(variante) ? variante : "attp";
  const limpio = limpiarTextoAttp(texto);
  const webp = await getWebpMux();
  const total = Math.max(1, Math.min(Number(frames) || FPS * DURACION_S, 60));
  const fotogramas = [];
  for (let i = 0; i < total; i++) {
    const svg = svgFotograma(limpio, { variante: cual, frame: i, frames: total });
    const imagen = await renderizador(svg);
    fotogramas.push(await webp.Image.generateFrame({
      buffer: imagen,
      delay: Math.round(1000 / FPS),
    }));
  }
  const buffer = await webp.Image.save(null, {
    frames: fotogramas,
    width: LADO,
    height: LADO,
    loops: 0,
    delay: Math.round(1000 / FPS),
  });
  if (!Buffer.isBuffer(buffer) || buffer.length < 100) {
    throw new Error("El sticker quedó vacío.");
  }
  return { buffer, variante: cual, bytes: buffer.length, frames: total };
}

export default generarAttp;
