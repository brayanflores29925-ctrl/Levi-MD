/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
import fs from 'fs';
import { spawn } from 'child_process';
import db from '../../src/services/ginko-db.js';
import { state } from '#lib/theme';

global.packSessions = global.packSessions || new Map();
global.packRecientes = global.packRecientes || [];
const clave = (msg) => msg.chat + '|' + msg.sender;

async function aWebp(buffer, ext) {
  const id = Date.now() + '-' + Math.random().toString(36).slice(2);
  const inp = `./tmp/packs-in-${id}.${ext}`;
  const out = `./tmp/packs-out-${id}.webp`;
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

async function procesar(obj) {
  if (!obj) return null;
  const mime = obj.mimetype || obj.msg?.mimetype || '';
  if (!/image|webp|video/i.test(mime)) return null;
  if (/video/i.test(mime) && (obj.msg?.seconds || 0) > 10) return null;
  let buffer = await obj.download();
  if (!buffer) return null;
  if (!Buffer.isBuffer(buffer)) buffer = Buffer.from(buffer);
  if (!buffer.length) return null;
  if (/webp/i.test(mime)) return buffer.toString('base64');
  const ext = /video/i.test(mime) ? 'mp4' : /png/i.test(mime) ? 'png' : 'jpg';
  return (await aWebp(buffer, ext)).toString('base64');
}

export default {
  command: ['packs', 'packmasivo'],
  category: 'stickers',
  description: 'Meter muchas fotos a un pack de stickers de una vez.',
  before: async ({ msg }) => {
    const mime = msg.mimetype || msg.msg?.mimetype || '';
    if (!/image|webp|video/i.test(mime)) return;
    if (/^\s*[./#!]packs\b/i.test(msg.text || '')) return;
    const ahora = Date.now();
    global.packRecientes = global.packRecientes.filter(r => ahora - r.t < 90000);
    global.packRecientes.push({ chat: msg.chat, sender: msg.sender, t: ahora, msg });
    if (global.packRecientes.length > 100) global.packRecientes.splice(0, global.packRecientes.length - 100);
    const s = global.packSessions.get(clave(msg));
    if (!s || ahora > s.expira || s.stickers.length >= s.max) return;
    try {
      const b64 = await procesar(msg);
      if (!b64) return;
      if (!s.stickers.includes(b64)) s.stickers.push(b64);
      s.expira = ahora + 5 * 60 * 1000;
      try { await msg.react('📥'); } catch {}
    } catch (e) { console.error('[PACKS]', e.message); }
  },
  run: async ({ msg, sock, args, usedPrefix }) => {
    try {
      const accion = (args[0] || '').toLowerCase();
      if (['listo', 'fin', 'terminar'].includes(accion)) {
        const s = global.packSessions.get(clave(msg));
        if (!s) return msg.reply(`《✧》No tienes una sesión abierta. Inicia con *${usedPrefix}packs nombre*`);
        global.packSessions.delete(clave(msg));
        if (!s.stickers.length) return msg.reply('《✧》No recibí ninguna foto, sesión cancelada.');
        const data = db.getStickersPack(msg.sender);
        const packs = data.packs || [];
        const pack = packs.find(p => p.name.toLowerCase() === s.nombre.toLowerCase());
        if (!pack) return msg.reply('《✧》El pack ya no existe.');
        let agregados = 0;
        for (const b64 of s.stickers) {
          if (pack.stickers.length >= 50) break;
          if (!pack.stickers.includes(b64)) { pack.stickers.push(b64); agregados++; }
        }
        pack.lastModified = Date.now().toString();
        db.setStickersPack(msg.sender, 'packs', packs);
        const buffers = pack.stickers.map(b => Buffer.from(b, 'base64')).filter(b => b.length);
        try {
          await sock.sendMessage(msg.chat, { stickerPack: { name: pack.name, publisher: pack.author, description: pack.desc, cover: buffers[0], stickers: buffers.map(b => ({ sticker: b, isAnimated: false, isLottie: false, emojis: ['🎭'] })) } }, { quoted: msg });
        } catch (e) { console.error('[PACKS enviar]', e.message); }
        return msg.reply(`《✧》Listo, agregué *${agregados}* stickers al pack \`${pack.name}\` (total: ${pack.stickers.length}/50).`);
      }
      if (['cancelar', 'cancel'].includes(accion)) {
        global.packSessions.delete(clave(msg));
        return msg.reply('《✧》Sesión cancelada.');
      }
      let nombre = args.join(' ').trim();
      if (!nombre) nombre = 'Pack ' + (msg.pushName || msg.sender.split('@')[0]).slice(0, 40);
      if (nombre.length < 4) nombre = 'Pack ' + nombre;
      if (nombre.length > 64) nombre = nombre.slice(0, 64);
      const data = db.getStickersPack(msg.sender);
      const packs = data.packs || [];
      let pack = packs.find(p => p.name.toLowerCase() === nombre.toLowerCase());
      if (!pack) {
        const user = db.getUser(msg.sender);
        pack = { id: Date.now().toString(), lastModified: Date.now().toString(), name: nombre, author: global.stickerBrand || '🍁 Ginko-MD', desc: `Paquete de stickers creado por ${user.name || msg.pushName || 'Desconocido'}`, stickers: [], spackpublic: 0 };
        packs.push(pack);
        db.setStickersPack(msg.sender, 'packs', packs);
      }
      const max = 50 - pack.stickers.length;
      if (max <= 0) return msg.reply(`《✧》El pack \`${pack.name}\` ya está lleno (50/50).`);
      const sesion = { nombre: pack.name, stickers: [], max, expira: Date.now() + 5 * 60 * 1000 };
      global.packSessions.set(clave(msg), sesion);
      const candidatos = [msg, msg.quoted, ...global.packRecientes.filter(r => r.chat === msg.chat && r.sender === msg.sender).map(r => r.msg)];
      for (const c of candidatos) {
        if (sesion.stickers.length >= max) break;
        try {
          const b64 = await procesar(c);
          if (b64 && !sesion.stickers.includes(b64) && !pack.stickers.includes(b64)) sesion.stickers.push(b64);
        } catch (e) { console.error('[PACKS inicial]', e.message); }
      }
      global.packRecientes = global.packRecientes.filter(r => !(r.chat === msg.chat && r.sender === msg.sender));
      const extra = sesion.stickers.length ? `\n> Ya agarré *${sesion.stickers.length}* foto(s) 📥` : '';
      return msg.reply(`《✧》Sesión abierta para el pack \`${pack.name}\` (${pack.stickers.length}/50).${extra}\n> Manda las demás fotos si faltan y al final escribe *${usedPrefix}packs listo* y te envío el pack.`);
    } catch (e) {
      await msg.reply(state('error', { detail: e.message }));
    }
  }
};
