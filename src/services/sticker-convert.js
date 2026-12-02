/**
 * Levi-MD - base Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
// ═══════════════════════════════════════════════════════════════════
//  sticker-convert.js — De sticker WebP a PNG o MP4 sin subirlo a nadie
//
//  `.toimg` dependía por completo de ezgif: si el sitio cambiaba el HTML
//  o se caía, el comando moría. Aquí se hace en casa:
//    · WebP estático → PNG con sharp;
//    · WebP animado → fotogramas con node-webpmux y MP4 con el ffmpeg
//      que ya trae el proyecto.
//  La ruta externa queda como último respaldo en el comando.
// ═══════════════════════════════════════════════════════════════════

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import sharp from "sharp";
import webp from "node-webpmux";
import { resolveFfmpeg } from "#lib/mp3Utils";

export const MAX_FRAMES = 180;

export function esWebpAnimado(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 32) return false;
  if (buffer.slice(0, 4).toString() !== "RIFF" || buffer.slice(8, 12).toString() !== "WEBP") {
    return false;
  }
  return buffer.includes(Buffer.from("ANIM")) || buffer.includes(Buffer.from("ANMF"));
}

function ejecutar(bin, args, timeoutMs) {
  return new Promise((resolve, reject) => {
    const proc = spawn(bin, args, { stdio: ["ignore", "ignore", "pipe"] });
    let stderr = "";
    const timer = setTimeout(() => {
      try { proc.kill("SIGKILL"); } catch {}
      reject(new Error("ffmpeg tardó demasiado."));
    }, timeoutMs);
    proc.stderr.on("data", (d) => { stderr += d.toString(); });
    proc.on("error", (e) => { clearTimeout(timer); reject(e); });
    proc.on("close", (code) => {
      clearTimeout(timer);
      if (code === 0) return resolve(true);
      reject(new Error(stderr.split("\n").slice(-5).join(" ").slice(0, 300) || `ffmpeg salió con ${code}`));
    });
  });
}

/** Convierte un WebP estático a PNG. */
export async function webpAPng(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 20) {
    throw new Error("El sticker está vacío o dañado.");
  }
  const salida = await sharp(buffer, { animated: false }).png().toBuffer();
  if (salida.length < 50) throw new Error("No se pudo convertir el sticker.");
  return salida;
}

/**
 * Convierte un WebP animado a MP4. `ffmpeg` y `demux` son inyectables
 * para pruebas sin binarios ni red.
 */
export async function webpAnimadoAMp4(buffer, {
  ffmpeg = null,
  demux = null,
  ejecutarImpl = null,
  fps = 15,
  timeoutMs = 60000,
} = {}) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 32) {
    throw new Error("El sticker animado está vacío o dañado.");
  }
  const bin = ffmpeg || (await resolveFfmpeg());
  if (!bin) throw new Error("No encontré ffmpeg para convertir el sticker.");

  let fotogramas;
  if (demux) {
    fotogramas = await demux(buffer);
  } else {
    const imagen = new webp.Image();
    await imagen.load(buffer);
    if (!imagen.hasAnim || !imagen.frames?.length) {
      throw new Error("El sticker no tiene animación.");
    }
    const total = Math.min(imagen.frames.length, MAX_FRAMES);
    fotogramas = await imagen.demux({ buffers: true, start: 0, end: total - 1 });
  }
  if (!Array.isArray(fotogramas) || !fotogramas.length) {
    throw new Error("No se pudieron extraer los fotogramas.");
  }

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "levi-sticker-"));
  try {
    for (const [i, frame] of fotogramas.entries()) {
      const png = await sharp(frame).png().toBuffer();
      fs.writeFileSync(path.join(dir, `f${String(i).padStart(3, "0")}.png`), png);
    }
    const salida = path.join(dir, "sticker.mp4");
    const args = [
      "-y", "-framerate", String(fps), "-i", path.join(dir, "f%03d.png"),
      "-an", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-movflags", "+faststart",
      salida,
    ];
    if (ejecutarImpl) await ejecutarImpl(bin, args, timeoutMs);
    else await ejecutar(bin, args, timeoutMs);
    const video = fs.readFileSync(salida);
    if (video.length < 100) throw new Error("El video convertido quedó vacío.");
    return video;
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

/** Elige PNG o MP4 según el contenido real del sticker. */
export async function convertirSticker(buffer, opciones = {}) {
  if (esWebpAnimado(buffer)) {
    return {
      tipo: "video",
      buffer: await webpAnimadoAMp4(buffer, opciones),
      contentType: "video/mp4",
    };
  }
  return { tipo: "image", buffer: await webpAPng(buffer), contentType: "image/png" };
}

export default convertirSticker;
