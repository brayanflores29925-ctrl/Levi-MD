/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
import { spawn } from "node:child_process";
import ffmpeg from "@ffmpeg-installer/ffmpeg";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

const CATEGORIAS = new Set(["angry", "bite", "blush", "bonk", "bully", "cry", "cuddle", "dance", "happy", "highfive", "hug", "kiss", "lick", "pat", "poke", "pout", "punch", "sad", "slap", "sleep", "smile", "smug", "wave", "wink"]);
const MAX_BYTES = 12 * 1024 * 1024;

async function bytesLimitados(response) {
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  if (Number(response.headers.get("content-length")) > MAX_BYTES) throw new Error("Archivo demasiado grande");
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.length;
    if (size > MAX_BYTES) { await response.body.cancel().catch(() => {}); throw new Error("Archivo demasiado grande"); }
    chunks.push(Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}

async function convertirGif(buffer) {
  const dir = await mkdtemp(path.join(tmpdir(), "shin-reaccion-"));
  const input = path.join(dir, "imagen.gif");
  try {
    await writeFile(input, buffer);
    return await new Promise((resolve, reject) => {
    const child = spawn(ffmpeg.path, ["-hide_banner", "-loglevel", "error", "-i", input, "-an", "-vf", "scale=trunc(iw/2)*2:trunc(ih/2)*2", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-movflags", "frag_keyframe+empty_moov", "-f", "mp4", "pipe:1"], { stdio: ["pipe", "pipe", "ignore"] });
    const chunks = [];
    let size = 0, done = false;
    const timer = setTimeout(() => finish(new Error("Conversión agotó el tiempo")), 20000);
    function finish(error, output) {
      if (done) return;
      done = true; clearTimeout(timer);
      if (error) { child.kill(); reject(error); } else resolve(output);
    }
    child.on("error", finish);
    child.stdin.on("error", () => {});
    child.stdout.on("data", part => {
      size += part.length;
      if (size > MAX_BYTES) return finish(new Error("Video demasiado grande"));
      chunks.push(part);
    });
    child.on("close", code => code === 0 && size > 1024 ? finish(null, Buffer.concat(chunks)) : finish(new Error("No se pudo convertir la animación")));
    child.stdin.end();
    });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

export async function obtenerReaccion(tipo) {
  if (!CATEGORIAS.has(tipo)) return null;
  const sources = [
    { url: `https://api.otakugifs.xyz/gif?reaction=${encodeURIComponent(tipo)}`, host: "cdn.otakugifs.xyz", get: json => json.url },
    { url: `https://nekos.life/api/v2/img/${encodeURIComponent(tipo)}`, host: "cdn.nekos.life", get: json => json.url },
  ];
  for (const source of sources) {
    try {
      const api = await fetch(source.url, { signal: AbortSignal.timeout(8000), redirect: "error" });
      if (!api.ok) continue;
      const data = await api.json();
      const url = new URL(source.get(data));
      if (url.protocol !== "https:" || url.hostname !== source.host || url.username || url.password || url.port) continue;
      const response = await fetch(url, { signal: AbortSignal.timeout(15000), redirect: "error" });
      const gif = await bytesLimitados(response);
      if (gif.subarray(0, 6).toString() !== "GIF89a" && gif.subarray(0, 6).toString() !== "GIF87a") continue;
      return await convertirGif(gif);
    } catch { /* Intentar la siguiente fuente. */ }
  }
  return null;
}
