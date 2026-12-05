/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { mkdtemp, writeFile, readFile, rm } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import os from 'node:os';
import path from 'node:path';
import { enviar } from './stiksound.js';
import { prepararAudioParaSticker, MAX_SEGUNDOS, MAX_BYTES_ENTRADA } from '../../src/lib/audioSticker.js';
import { resolveFfmpeg } from '../../src/lib/mp3Utils.js';
import { estaInstalado } from '../../src/lib/patchStickerSonido.js';
import { state } from '#lib/theme';

const exec = promisify(execFile);
const MAX_WEBP = 1024 * 1024;

// El video propio tiene prioridad: puede venir con el comando como caption
// incluso cuando también responde a otro mensaje.
export function elegirVideo(msg) {
  if (msg.message?.videoMessage || /^video\//i.test(msg.mimetype || '')) return msg;
  const q = msg.quoted;
  if (q && (q.message?.videoMessage || /^video\//i.test(q.mimetype || q.msg?.mimetype || ''))) return q;
  return null;
}

export async function convertirVideo(input, output, ffmpeg) {
  // Audio y animación empiezan juntos y se recortan al mismo límite.
  // Reducimos calidad y FPS si el video produce un WebP demasiado pesado.
  for (const [fps, quality, size] of [[10, 55, 512], [8, 40, 512], [6, 30, 384]]) {
    await exec(ffmpeg, [
      '-hide_banner', '-loglevel', 'error', '-y', '-i', input, '-t', String(MAX_SEGUNDOS),
      '-vf', `fps=${fps},scale=${size}:${size}:force_original_aspect_ratio=decrease,pad=${size}:${size}:(ow-iw)/2:(oh-ih)/2:color=0x00000000`,
      '-an', '-c:v', 'libwebp_anim', '-preset', 'picture', '-compression_level', '6',
      '-q:v', String(quality), '-loop', '0', output,
    ], { timeout: 120000, maxBuffer: 1024 * 1024 });
    const buffer = await readFile(output);
    if (buffer.length && buffer.length <= MAX_WEBP) return buffer;
  }
  throw new Error('El video es demasiado pesado para convertirlo en sticker; prueba uno más corto.');
}

export async function crearStickerConAudio({ msg, sock, usedPrefix = '.', command = 'saudio' }) {
  let dir, preparado;
  try {
    const target = elegirVideo(msg);
    if (!target) return await msg.reply(`❌ Envía un video con *${usedPrefix}${command}* o responde a un video con ese comando.`);
    if (!estaInstalado()) throw new Error('El módulo de stickers con sonido no está activo. Reinicia el bot y revisa .sks estado.');
    const buf = await target.download();
    if (!buf?.length) throw new Error('No pude descargar el video.');
    if (buf.length > MAX_BYTES_ENTRADA) throw new Error('El video supera 25 MB; envía uno más pequeño.');
    await msg.react('⏳');
    const ffmpeg = process.env.FFMPEG_PATH || await resolveFfmpeg();
    if (!ffmpeg) throw new Error('No encontré ffmpeg. Instálalo para convertir el video.');
    dir = await mkdtemp(path.join(os.tmpdir(), 'levi-saudio-'));
    const input = path.join(dir, 'video');
    const output = path.join(dir, 'sticker.webp');
    await writeFile(input, buf);
    try {
      preparado = await prepararAudioParaSticker(input, { ffmpeg, salida: path.join(dir, 'audio.ogg') });
    } catch (err) {
      throw new Error(`No pude extraer el audio del video. Comprueba que tenga sonido y que ffmpeg tenga Opus. ${err.message}`);
    }
    const stickerBuf = await convertirVideo(input, output, ffmpeg);
    return await enviar({ msg, sock, sticker: { buffer: stickerBuf, animado: true }, preparado, sonido: { nombre: 'sonido del video' } });
  } catch (e) {
    return await msg.reply(state('error', { detail: e?.message || 'algo salió mal' }));
  } finally {
    if (dir) await rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}

export default {
  command: ['saudio', 'sa', 'saudios'],
  category: 'stickers',
  description: 'Crea un sticker con el sonido del video.',
  run: crearStickerConAudio,
};
