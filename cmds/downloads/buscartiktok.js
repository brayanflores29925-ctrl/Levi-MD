import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { sendAlbum } from '#lib/album';
import { resolveYtdlpBinary } from '#lib/fastFetch';

const execFileAsync = promisify(execFile);

export default {
  command: ['buscartiktok', 'btt', 'buscartt'],
  category: 'downloads',
  description: 'Buscar y descargar videos de PeerTube.',

  run: async ({ msg, sock, args }) => {
    const query = (Array.isArray(args) ? args.join(' ') : String(args || '')).trim();

    if (!query) {
      return msg.reply(
        '🔎 Escribe qué video deseas buscar.\n\n' +
        'Ejemplo: *.buscartiktok G6 comando*\n\n' +
        'Los resultados provienen de PeerTube y otras instancias compatibles.'
      );
    }

    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'levi-video-'));
    const videos = [];

    try {
      await msg.react('🔍');
      await msg.reply(`🔎 *Buscando videos...*\n> ${query}`);

      const response = await fetch(
        `https://sepiasearch.org/api/v1/search/videos?search=${encodeURIComponent(query)}&count=30`,
        {
          headers: { 'User-Agent': 'Levi-MD/1.0' },
          signal: AbortSignal.timeout(25000)
        }
      );

      if (!response.ok) throw new Error(`SepiaSearch HTTP ${response.status}`);

      const json = await response.json();

      const results = (json.data || [])
        .filter(v =>
          v.url?.startsWith('https://') &&
          v.nsfw === false &&
          v.isLive !== true &&
          (!v.privacy || v.privacy.id === 1) &&
          (!v.duration || v.duration <= 900)
        )
        .slice(0, 20);

      if (!results.length) {
        return msg.reply('❌ No encontré videos públicos para esa búsqueda.');
      }

      const ytdlp = await resolveYtdlpBinary() || 'yt-dlp';

      for (const video of results) {
        if (videos.length >= 5) break;

        const index = videos.length;
        const output = path.join(tempDir, `${index}.%(ext)s`);

        try {
          await execFileAsync(ytdlp, [
            '--no-playlist',
            '--no-warnings',
            '--no-progress',
            '--max-filesize', '15M',
            '-f', 'best[height<=480][ext=mp4]/best[height<=480]/best',
            '-o', output,
            '--',
            video.url
          ], {
            timeout: 120000,
            maxBuffer: 4 * 1024 * 1024
          });

          const files = await fs.readdir(tempDir);
          const file = files.find(name => name.startsWith(`${index}.`));

          if (!file) continue;

          const filePath = path.join(tempDir, file);
          const stat = await fs.stat(filePath);

          if (!stat.size || stat.size > 15 * 1024 * 1024) continue;

          const buffer = await fs.readFile(filePath);

          videos.push({
            video: buffer,
            caption: `🎬 ${video.name || 'Video'}\n🌐 PeerTube\n🔎 ${query}`
          });

        } catch (error) {
          console.warn('[BUSCARTIKTOK] Descarga omitida:', video.url, error.message);
        }
      }

      if (!videos.length) {
        return msg.reply('❌ Encontré resultados, pero no pude descargar sus videos.');
      }

      if (videos.length >= 2) {
        const album = await sendAlbum(sock, msg.chat, videos, { quoted: msg });

        if (album?.sent) {
          await msg.react('✅');
          return;
        }
      }

      for (const item of videos) {
        await sock.sendMessage(
          msg.chat,
          { video: item.video, caption: item.caption, mimetype: 'video/mp4' },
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
