/**
 * Levi-MD - base Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
// ═══════════════════════════════════════════════════════════════════
//  emojimix.js — Combinaciones de Emoji Kitchen sin depender de Vercel
//
//  El antiguo `emojik.vercel.app` responde 402 DEPLOYMENT_DISABLED.
//  El índice local conserva, para cada pareja de emojis, la ruta de la
//  imagen más reciente del catálogo comunitario de Emoji Kitchen
//  (xsalazar/emoji-kitchen-backend, datos de Google). Sólo se descarga
//  la mezcla solicitada desde gstatic.com; el índice completo se guarda
//  comprimido (1,9 MB) y se carga una sola vez por proceso.
// ═══════════════════════════════════════════════════════════════════

import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const RAIZ = path.resolve(process.cwd(), "assets", "data", "emojimix.json.gz");
const BASE_GSTATIC = "https://www.gstatic.com/android/keyboard/emojikitchen/";

let indice = null;
let aviso = false;

export function codigoEmoji(emoji) {
  return [...String(emoji || "").trim()]
    .map((c) => c.codePointAt(0).toString(16))
    .join("-");
}

function cargar() {
  if (indice) return indice;
  try {
    indice = JSON.parse(zlib.gunzipSync(fs.readFileSync(RAIZ)).toString("utf8"));
  } catch (e) {
    if (!aviso) {
      aviso = true;
      console.warn(`[emojimix] no se pudo leer ${RAIZ}: ${e.message}`);
    }
    indice = {};
  }
  return indice;
}

/** URL de gstatic para la pareja; null si esa combinación no existe. */
export function urlEmojimix(emoji1, emoji2) {
  const a = codigoEmoji(emoji1);
  const b = codigoEmoji(emoji2);
  if (!a || !b || /[^0-9a-f-]/.test(a) || /[^0-9a-f-]/.test(b)) return null;
  const idx = cargar();
  const ruta = idx[`${a}_${b}`] || idx[`${b}_${a}`];
  return ruta ? BASE_GSTATIC + ruta : null;
}

export function esImagen(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 100) return false;
  // PNG, JPEG o WebP: evita aceptar HTML de error como si fuera sticker.
  return (
    (buffer[0] === 0x89 && buffer[1] === 0x50) ||
    (buffer[0] === 0xff && buffer[1] === 0xd8) ||
    (buffer.slice(0, 4).toString() === "RIFF" && buffer.slice(8, 12).toString() === "WEBP")
  );
}

/**
 * Descarga la mezcla. Acepta un `fetchImpl` para pruebas sin red.
 * @returns {Promise<Buffer|null>}
 */
export async function getEmojiMix(emoji1, emoji2, { fetchImpl = fetch, timeoutMs = 15000 } = {}) {
  const url = urlEmojimix(emoji1, emoji2);
  if (!url) return null;
  try {
    const res = await fetchImpl(url, {
      headers: { "User-Agent": "Levi-MD/3.9 (+https://github.com/brayanflores29925-ctrl/Levi-MD)" },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return null;
    const buffer = Buffer.from(await res.arrayBuffer());
    return esImagen(buffer) ? buffer : null;
  } catch {
    return null;
  }
}

/** Sólo para pruebas: vacía la caché del índice. */
export function reiniciarEmojimix() {
  indice = null;
  aviso = false;
}

export default { codigoEmoji, urlEmojimix, getEmojiMix, esImagen, reiniciarEmojimix };
