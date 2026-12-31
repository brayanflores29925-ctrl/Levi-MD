/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
import fs from 'fs';
import axios from 'axios';
import { spawn } from 'child_process';
import { createProgress, renderBar } from '#lib/progress';

async function aWebp(buffer, ext) {
  fs.mkdirSync('./tmp', { recursive: true });

  const id = Date.now() + '-' + Math.random().toString(36).slice(2);
  const inp = `./tmp/stickerly-in-${id}.${ext}`;
  const out = `./tmp/stickerly-out-${id}.webp`;

  fs.writeFileSync(inp, buffer);

  try {
    await new Promise((resolve, reject) => {
      const p = spawn('ffmpeg', [
        '-y', '-i', inp,
        '-vf',
        'scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000,format=rgba,format=yuva420p',
        '-an',
        '-c:v', 'libwebp_anim',
        '-preset', 'picture',
        '-compression_level', '6',
        '-q:v', '70',
        '-loop', '0',
        out
      ], { stdio: ['ignore', 'pipe', 'pipe'] });

      let err = '';
      p.stderr.on('data', d => err += d.toString());
      p.on('error', reject);
      p.on('close', c => {
        c === 0 ? resolve() : reject(new Error(err.slice(-300)));
      });
    });

    return fs.readFileSync(out);
  } finally {
    try { fs.unlinkSync(inp); } catch {}
    try { fs.unlinkSync(out); } catch {}
  }
}

export default {
  command: [
    'stickerly',
    'buscarpack',
    'packsearch',
    'buscapks',
    'buscarpacks'
  ],
  category: 'stickers',
  description: 'Buscar y enviar paquetes de stickers de Sticker.ly.',

  run: async ({ msg, sock, text, usedPrefix, command }) => {
    const q = (text || '').trim();

    if (!q) {
      return msg.reply(
        `《✧》Escribe qué buscar.\nEjemplo: *${usedPrefix}${command} anime*`
      );
    }

    const prog = createProgress(sock, msg.chat, {
      quoted: msg,
      minGapMs: 1000
    });

    let timer;
    let porcentaje = 10;

    try {
      prog.start(
        `⏳ BUSCANDO PACKS DE STICKER.LY\n\n` +
        `${renderBar(porcentaje, 9)}\n` +
        `▸ Consulta: ${q}\n` +
        `▸ Estado: Conectando con Sticker.ly...`
      );

      timer = setInterval(() => {
        porcentaje = porcentaje >= 85 ? 20 : porcentaje + 10;

        prog.update(
          `⏳ BUSCANDO PACKS DE STICKER.LY\n\n` +
          `${renderBar(porcentaje, 9)}\n` +
          `▸ Consulta: ${q}\n` +
          `▸ Estado: Procesando resultados...`
        );
      }, 1100);

      const { data } = await axios.get(
        'https://gus-api-sioo.onrender.com/v1/stickerpack',
        {
          params: { q },
          timeout: 60000
        }
      );

      if (timer) clearInterval(timer);
      timer = null;

      const r = data?.result;
      const stickers = (r?.stickers || [])
        .filter(st => typeof st?.image === 'string' && /^https?:\/\//i.test(st.image))
        .slice(0, 30);

      if (!data?.status || !stickers.length) {
        prog.fail(`❌ No encontré packs de stickers para: ${q}`);
        return;
      }

      prog.update(
        `📦 PACK ENCONTRADO\n\n` +
        `${renderBar(45, 9)}\n` +
        `▸ Nombre: ${r.pack?.name || q}\n` +
        `▸ Stickers disponibles: ${stickers.length}\n` +
        `▸ Estado: Descargando imágenes...`
      );

      const buffers = [];

      for (let i = 0; i < stickers.length; i++) {
        const st = stickers[i];

        try {
          const img = await axios.get(st.image, {
            responseType: 'arraybuffer',
            timeout: 45000,
            headers: {
              'User-Agent': 'Mozilla/5.0'
            }
          });

          const original = Buffer.from(img.data);
          if (!original.length) continue;

          const ext = (st.image.split('.').pop() || 'png')
            .split('?')[0]
            .toLowerCase();

          const formato = ['png', 'jpg', 'jpeg', 'gif', 'webp']
            .includes(ext) ? ext : 'png';

          const convertido = await aWebp(original, formato);

          if (Buffer.isBuffer(convertido) && convertido.length) {
            buffers.push(convertido);
          }
        } catch (e) {
          console.error('[STICKERLY]', e.message);
        }

        const avance = 50 + Math.round(((i + 1) / stickers.length) * 40);

        prog.update(
          `📥 DESCARGANDO STICKERS\n\n` +
          `${renderBar(avance, 9)}\n` +
          `▸ Consulta: ${q}\n` +
          `▸ Descargados: ${i + 1}/${stickers.length}\n` +
          `▸ Válidos: ${buffers.length}\n` +
          `▸ Estado: Preparando paquete...`
        );
      }

      if (!buffers.length) {
        prog.fail('❌ Encontré el pack, pero no pude descargar sus stickers.');
        return;
      }

      const nombre = (r.pack?.name || q).slice(0, 64);
      const autor = r.pack?.author || 'Sticker.ly';
      const url = r.pack?.url || '';

      prog.update(
        `📦 PREPARANDO PAQUETE\n\n` +
        `${renderBar(95, 9)}\n` +
        `▸ Nombre: ${nombre}\n` +
        `▸ Stickers listos: ${buffers.length}\n` +
        `▸ Estado: Enviando a WhatsApp...`
      );

      // Mismo formato de envío que cmds/stickers/packs.js
      await sock.sendMessage(
        msg.chat,
        {
          stickerPack: {
            name: nombre,
            publisher: autor,
            description: `Pack de Sticker.ly: ${url}`,
            cover: buffers[0],
            stickers: buffers.map(b => ({
              data: b,
              mimetype: 'image/webp',
              isAnimated: false,
              isLottie: false,
              emojis: ['🎭']
            }))
          }
        },
        { quoted: msg }
      );

      prog.finish(
        `✅ PACK ENVIADO CORRECTAMENTE\n\n` +
        `${renderBar(100, 9)}\n` +
        `▸ Nombre: ${nombre}\n` +
        `▸ Autor: ${autor}\n` +
        `▸ Stickers enviados: ${buffers.length}\n` +
        `▸ Estado: Completado`
      );

      await msg.react('✅').catch(() => {});

    } catch (e) {
      if (timer) clearInterval(timer);

      console.error('[STICKERLY ERROR]', e);

      prog.fail(
        `❌ ERROR AL BUSCAR EL PACK\n\n` +
        `${e.message || 'No se pudo completar la búsqueda.'}`
      );
    }
  }
};
