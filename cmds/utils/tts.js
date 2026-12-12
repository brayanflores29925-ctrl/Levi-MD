/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
// TTS (Texto a nota de voz) con voz femenina Dalia (Microsoft Edge, GRATIS, sin key).
// Uso: .tts <texto>
import { synthesize } from '#lib/edgeTTS';
// Onda propia: WhatsApp dibuja la rayita plana cuando el audio no
// trae waveform. Aquí se firma la onda a partir del propio texto, así
// que cada nota de voz sale con un dibujo distinto y reconocible.
import { sendVoiceArt } from '#lib/voice-art';
import { spawn } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';

export default {
  command: ['tts', 'voz', 'decirvoz', 'speak'],
  category: 'utils',
  description: 'Convierte texto a nota de voz con voz femenina en español.',
  run: async ({ msg, sock, args, usedPrefix }) => {
    if (!args[0]) {
      return msg.reply(`🎙️ *Texto a nota de voz*\n\nEscribe: *${usedPrefix}tts <texto>*\n\nEjemplo: *${usedPrefix}tts Hola, soy Ginko MD*`);
    }

    const raw = args.join(' ').trim();
    if (!raw) return msg.reply('⚠️ Escribe el texto que quieres convertir en nota de voz.');

    await msg.react('🎙️');

    try {
      const mp3Buf = await synthesize(raw);
      if (!mp3Buf || mp3Buf.length < 500) throw new Error('Audio vacío');

      // Convertir mp3 -> ogg/opus que es lo que WhatsApp espera para nota de voz.
      // Si no hay ffmpeg, se manda el mp3 como audio normal (no ptt) para que no salga corrupto.
      const toOgg = (buf) => new Promise((res) => {
        try {
          const ff = spawn('ffmpeg', ['-y', '-i', 'pipe:0', '-vn', '-c:a', 'libopus', '-f', 'ogg', 'pipe:1'], { stdio: ['pipe', 'pipe', 'ignore'] });
          const out = [];
          ff.stdout.on('data', d => out.push(d));
          ff.on('error', () => res(null));
          ff.on('close', (code) => res(code === 0 && out.length ? Buffer.concat(out) : null));
          ff.stdin.on('error', () => {});
          ff.stdin.end(buf);
        } catch { res(null); }
      });
      const oggBuf = await toOgg(mp3Buf);

      if (oggBuf) {
        const arte = await sendVoiceArt(sock, msg.chat, {
          audio: oggBuf,
          mimetype: 'audio/ogg; codecs=opus',
          patron: 'firma',
          semilla: raw,
          quoted: msg.full || msg,
        });
        if (!arte.sent) {
          await sock.sendMessage(msg.chat, { audio: oggBuf, mimetype: 'audio/ogg; codecs=opus', ptt: true }, { quoted: msg });
        }
      } else {
        // Sin ffmpeg: audio normal, NO ptt, para que WhatsApp lo reproduzca
        await sock.sendMessage(msg.chat, { audio: mp3Buf, mimetype: 'audio/mpeg' }, { quoted: msg });
      }

      await msg.react('✅');
    } catch (e) {
      await msg.reply(`❌ No pude generar el audio: ${e.message || e}`);
      await msg.react('❌');
    }
  }
};
