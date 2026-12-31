/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
import fs from 'fs';
import axios from 'axios';
import { spawn } from 'child_process';
import { state } from '#lib/theme';

async function aWebp(buffer, ext) {
  fs.mkdirSync('./tmp', { recursive: true });
  const id = Date.now() + '-' + Math.random().toString(36).slice(2);
  const inp = `./tmp/stickerly-in-${id}.${ext}`;
  const out = `./tmp/stickerly-out-${id}.webp`;
  fs.writeFileSync(inp, buffer);
  try {
    await new Promise((resolve, reject) => {
      const p = spawn('ffmpeg', ['-y', '-i', inp, '-vf', 'scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000,format=rgba,format=yuva420p', '-an', '-c:v', 'libwebp_anim', '-preset', 'picture', '-compression_level', '6', '-q:v', '70', '-loop', '0', out], { stdio: ['ignore', 'pipe', 'pipe'] });
      let err = '';
      p.stderr.on('data', d => err += d.toString());
      p.on('close', c => c === 0 ? resolve() : reject(new Error(err.slice(-300))));
    });
    return fs.readFileSync(out);
  } finally {
    try { fs.unlinkSync(inp); } catch {}
    try { fs.unlinkSync(out); } catch {}
  }
}

export default {
  command: ['stickerly', 'buscarpack', 'packsearch'],
  category: 'stickers',
  description: 'Buscar un pack de stickers en Sticker.ly.',
  run: async ({ msg, sock, text, usedPrefix, command }) => {
    try {
      const q = (text || '').trim();
      if (!q) return msg.reply(`《✧》Escribe qué buscar. Ejemplo: *${usedPrefix}${command} anime*`);
      await msg.react('🔍').catch(() => {});
      const { data } = await axios.get('https://gus-api-sioo.onrender.com/v1/stickerpack', { params: { q }, timeout: 60000 });
      const r = data?.result;
      if (!data?.status || !r?.stickers?.length) return msg.reply(`《✧》No encontré packs de *${q}*.`);
      const buffers = [];
      for (const st of r.stickers.slice(0, 30)) {
        try {
          const img = await axios.get(st.image, { responseType: 'arraybuffer', timeout: 60000 });
          const ext = (st.image.split('.').pop() || 'png').split('?')[0].toLowerCase();
          buffers.push(await aWebp(Buffer.from(img.data), ['png','jpg','jpeg','gif','webp'].includes(ext) ? ext : 'png'));
        } catch (e) { console.error('[STICKERLY]', e.message); }
      }
      if (!buffers.length) return msg.reply('《✧》Encontré el pack pero no pude bajar los stickers.');
      await sock.sendMessage(msg.chat, { stickerPack: { name: (r.pack?.name || q).slice(0, 64), publisher: r.pack?.author || 'Sticker.ly', description: `Pack de Sticker.ly: ${r.pack?.url || ''}`, cover: buffers[0], stickers: buffers.map(b => ({ sticker: b, isAnimated: false, isLottie: false, emojis: ['🎭'] })) } }, { quoted: msg });
      await msg.react('✅').catch(() => {});
    } catch (e) {
      await msg.reply(state('error', { detail: e.message }));
    }
  }
};
