/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { sendAlbum } from '#lib/album';
import { resolveYtdlpBinary } from '#lib/fastFetch';

const exec = promisify(execFile);
const MAX_SIZE = 12 * 1024 * 1024;

async function ejecutar(bin, args, timeout = 35000) {
  return exec(bin, args, {
    timeout,
    maxBuffer: 4 * 1024 * 1024
  });
}

async function prepararVideo(input, output, ffmpeg, ffprobe) {
  const { stdout } = await ejecutar(ffprobe, [
    '-v', 'error',
    '-show_entries', 'stream=codec_type,codec_name',
    '-of', 'json',
    input
  ], 10000);

  const streams = JSON.parse(stdout).streams || [];
  const video = streams.find(s => s.codec_type === 'video');
  const audio = streams.find(s => s.codec_type === 'audio');

  if (!video) throw new Error('Archivo sin video');

  const compatible =
    video.codec_name === 'h264' &&
    (!audio || audio.codec_name === 'aac');

  const args = compatible
    ? ['-y', '-i', input, '-map', '0:v:0', '-map', '0:a:0?', '-c', 'copy', '-movflags', '+faststart', output]
    : [
        '-y', '-i', input,
        '-map', '0:v:0', '-map', '0:a:0?',
        '-vf', 'scale=-2:480:force_original_aspect_ratio=decrease',
        '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '28',
        '-pix_fmt', 'yuv420p',
        '-c:a', 'aac', '-b:a', '96k',
        '-movflags', '+faststart',
        output
      ];

  await ejecutar(ffmpeg, args, 45000);

  const stat = await fs.stat(output);
  if (!stat.size || stat.size > MAX_SIZE) {
    throw new Error('Video demasiado grande o vacío');
  }

  const check = await ejecutar(ffprobe, [
    '-v', 'error',
    '-show_entries', 'stream=codec_type,codec_name',
    '-of', 'json',
    output
  ], 10000);

  const finalStreams = JSON.parse(check.stdout).streams || [];
  const finalVideo = finalStreams.find(s => s.codec_type === 'video');

  if (!finalVideo || finalVideo.codec_name !== 'h264') {
    throw new Error('MP4 incompatible');
  }

  return await fs.readFile(output);
}

export default {
  command: ['buscartiktok', 'btt', 'buscartt'],
  category: 'downloads',
  description: 'Buscar y descargar videos de PeerTube.',

  run: async ({ msg, sock, args }) => {
    const query = (Array.isArray(args) ? args.join(' ') : String(args || '')).trim();

    if (!query) {
      return msg.reply(
        '🔎 Escribe qué video deseas buscar.\n\n' +
        'Ejemplo: *.buscartiktok música*\n\n' +
        'Los resultados provienen de PeerTube, no de TikTok.'
      );
    }

    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'levi-video-'));
    const videos = [];

    try {
      await msg.react('🔍');
      await msg.reply(`🔎 *Buscando videos...*\n> ${query}`);

      const response = await fetch(
        `https://sepiasearch.org/api/v1/search/videos?search=${encodeURIComponent(query)}&count=8`,
        {
          headers: { 'User-Agent': 'Levi-MD/1.0' },
          signal: AbortSignal.timeout(8000)
        }
      );

      if (!response.ok) throw new Error(`SepiaSearch HTTP ${response.status}`);

      const json = await response.json();
      const results = (json.data || []).filter(v =>
        v.url?.startsWith('https://') &&
        v.nsfw === false &&
        v.isLive !== true &&
        (!v.privacy || v.privacy.id === 1) &&
        Number(v.duration) > 0 &&
        Number(v.duration) <= 150
      ).slice(0, 6);

      if (!results.length) {
        return msg.reply('❌ No encontré videos públicos adecuados para esa búsqueda.');
      }

      const ytdlp = await resolveYtdlpBinary() || 'yt-dlp';
      const ffmpeg = 'ffmpeg';
      const ffprobe = 'ffprobe';

      let cursor = 0;

      const worker = async () => {
        while (cursor < results.length && videos.length < 5) {
          const index = cursor++;
          const video = results[index];
          const base = path.join(tempDir, String(index));
          const output = `${base}.%(ext)s`;
          const ready = path.join(tempDir, `${index}-ready.mp4`);

          try {
            await ejecutar(ytdlp, [
              '--no-playlist',
              '--no-warnings',
              '--no-progress',
              '--socket-timeout', '7',
              '--retries', '1',
              '--fragment-retries', '1',
              '--max-filesize', '9M',
              '-f', 'best[height<=480][ext=mp4]/best[height<=480]/best',
              '-o', output,
              '--',
              video.url
            ], 22000);

            const files = await fs.readdir(tempDir);
            const file = files.find(name =>
              name.startsWith(`${index}.`) &&
              !name.endsWith('-ready.mp4')
            );

            if (!file) continue;

            const buffer = await prepararVideo(
              path.join(tempDir, file),
              ready,
              ffmpeg,
              ffprobe
            );

            videos.push({
              video: buffer,
              caption: `🎬 ${video.name || 'Video'}\n🌐 PeerTube\n🔎 ${query}`
            });

          } catch (error) {
            console.warn('[BUSCARTIKTOK] Video omitido:', error.message);
          }
        }
      };

      await Promise.all(Array.from(
        { length: Math.min(3, results.length) },
        () => worker()
      ));

      if (!videos.length) {
        return msg.reply('❌ No pude preparar videos compatibles para WhatsApp.');
      }

      if (videos.length >= 2) {
        const album = await sendAlbum(sock, msg.chat, videos, { quoted: msg });

        if (album?.sent) {
          console.log(`[BUSCARTIKTOK] Álbum enviado: ${album.enviados}/${videos.length}`);
          await msg.react('✅');
          return;
        }

        console.warn('[BUSCARTIKTOK] Falló el álbum:', album?.error);
      }

      for (const item of videos) {
        await sock.sendMessage(
          msg.chat,
          {
            video: item.video,
            caption: item.caption,
            mimetype: 'video/mp4'
          },
          { quoted: msg }
        );
      }

      await msg.react('✅');

    } catch (error) {
      console.error('[BUSCARTIKTOK] Error:', error?.stack || error);
      return msg.reply('❌ No se pudo completar la búsqueda. Inténtalo más tarde.');
    } finally {
      await fs.rm(tempDir, { recursive: true, force: true }).catch(() => {});
    }
  }
};
