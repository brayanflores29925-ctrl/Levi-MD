/**
 * Levi-MD - base Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
// ═══════════════════════════════════════════════════════════════════
//  mejora-imagen.js — Mejora local sin cuota ni API externa
//
//  VectorInk responde 429 `ip_limit` cuando se agota su uso gratuito.
//  Antes `.hd` terminaba en «no se pudo mejorar». Este respaldo usa el
//  sharp que ya trae el proyecto: normaliza, amplía hasta 2×, ajusta
//  brillo/saturación y aplica enfoque. No inventa detalle como una IA,
//  pero entrega una imagen más limpia sin depender de terceros.
// ═══════════════════════════════════════════════════════════════════

import sharp from "sharp";

export const MAX_LADO = 2560;

export async function mejorarLocal(buffer, { factor = 2, maxLado = MAX_LADO, formato = "jpeg" } = {}) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 10) {
    throw new Error("La imagen está vacía o dañada.");
  }
  const base = sharp(buffer, { failOn: "none" }).rotate();
  const meta = await base.metadata();
  if (!meta.width || !meta.height) throw new Error("No pude leer la imagen.");

  const escala = Math.max(1, Math.min(Number(factor) || 2, 4));
  const anchoDestino = Math.min(Math.round(meta.width * escala), maxLado);
  const altoDestino = Math.min(Math.round(meta.height * escala), maxLado);

  let salida = base
    .resize({ width: anchoDestino, height: altoDestino, fit: "inside", withoutEnlargement: false })
    .normalise()
    .modulate({ brightness: 1.02, saturation: 1.06 })
    .sharpen({ sigma: 1.05 });

  salida = formato === "png"
    ? salida.png({ compressionLevel: 8 })
    : salida.jpeg({ quality: 92, mozjpeg: true });

  const data = await salida.toBuffer();
  const info = await sharp(data).metadata();
  return {
    buffer: data,
    contentType: formato === "png" ? "image/png" : "image/jpeg",
    ancho: info.width,
    alto: info.height,
    proveedor: "local",
  };
}

export default mejorarLocal;
