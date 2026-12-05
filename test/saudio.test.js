/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import cmd, { elegirVideo, convertirVideo } from '../cmds/stickers/saudios.js';
import s2 from '../cmds/stickers/s2.js';
import { prepararAudioParaSticker } from '../src/lib/audioSticker.js';

test('saudio, sa y saudios comparten el comando y s2 usa la misma implementación', () => {
  assert.deepEqual(cmd.command, ['saudio', 'sa', 'saudios']);
  assert.equal(s2.run, cmd.run);
});

test('elige video directo aun cuando haya una cita, y también video citado', () => {
  const quoted = { message: { videoMessage: {} } };
  const msg = { message: { videoMessage: {} }, quoted };
  assert.equal(elegirVideo(msg), msg);
  assert.equal(elegirVideo({ message: {}, quoted }), quoted);
  assert.equal(elegirVideo({ message: {}, quoted: { mimetype: 'image/jpeg' } }), null);
});

test('sin video responde con instrucciones, sin intentar descargar', async () => {
  let reply;
  await cmd.run({ msg: { message: {}, reply: async text => { reply = text; } }, sock: {}, usedPrefix: '.', command: 'sa' });
  assert.match(reply, /\.sa/);
});

test('convierte video con sonido a WebP animado y Ogg/Opus recortados', { skip: !process.env.TEST_FFMPEG }, async () => {
  const ffmpeg = process.env.TEST_FFMPEG;
  const dir = await mkdtemp(path.join(os.tmpdir(), 'saudio-test-'));
  try {
    const input = path.join(dir, 'video.mp4');
    const webp = path.join(dir, 'sticker.webp');
    execFileSync(ffmpeg, ['-loglevel','error','-y', '-f','lavfi','-i','testsrc=size=128x128:rate=10', '-f','lavfi','-i','sine=frequency=440:sample_rate=48000', '-t','23', '-c:v','libx264','-pix_fmt','yuv420p','-c:a','aac',input]);
    const audio = await prepararAudioParaSticker(input, { ffmpeg, ffprobe: '/bin/false', salida: path.join(dir, 'audio.ogg') });
    const sticker = await convertirVideo(input, webp, ffmpeg);
    assert.equal(audio.buffer.subarray(0, 4).toString(), 'OggS');
    assert.ok(audio.recortado);
    assert.ok(audio.segundos <= 20);
    assert.equal(sticker.subarray(0, 4).toString(), 'RIFF');
    assert.equal(sticker.subarray(8, 12).toString(), 'WEBP');
    assert.ok(sticker.includes(Buffer.from('ANIM')));
    assert.ok(sticker.length <= 1024 * 1024);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test('comando completo envía video adjunto como sticker con audio', { skip: !process.env.TEST_FFMPEG }, async () => {
  const { readFile, symlink } = await import('node:fs/promises');
  const { proto } = await import('baileys');
  const { instalar, desinstalar } = await import('../src/lib/patchStickerSonido.js');
  const { esStickerConSonido, extraerAudio } = await import('../src/lib/stickerSonido.js');
  const { instalarGuardia } = await import('../src/lib/wa-guard.js');
  const dir = await mkdtemp(path.join(os.tmpdir(), 'saudio-flow-'));
  const oldFfmpeg = process.env.FFMPEG_PATH, oldPath = process.env.PATH;
  try {
    process.env.FFMPEG_PATH = process.env.TEST_FFMPEG;
    // Evita descargar ffprobe en este entorno de pruebas.
    await symlink('/bin/false', path.join(dir, 'ffprobe'));
    process.env.PATH = `${dir}:${oldPath}`;
    const video = path.join(dir, 'video.mp4');
    execFileSync(process.env.TEST_FFMPEG, ['-loglevel','error','-y','-f','lavfi','-i','testsrc=size=128x128:rate=10','-f','lavfi','-i','sine=frequency=440:sample_rate=48000','-t','2','-c:v','libx264','-pix_fmt','yuv420p','-c:a','aac',video]);
    instalar(proto);
    const relays = [], responses = [], uploads = [];
    const sock = instalarGuardia({
      user: { id: '123@s.whatsapp.net' },
      waUploadToServer: async (_file, opts) => { uploads.push(opts.mediaType); return { mediaUrl: 'https://mmg.whatsapp.net/test', directPath: '/test' }; },
      relayMessage: async (jid, message) => { relays.push({ jid, bytes: proto.Message.encode(message).finish() }); return 'OK'; },
    });
    const msg = { chat: '123@g.us', message: { videoMessage: { mimetype: 'video/mp4' } }, full: { key: { remoteJid: '123@g.us', id: '123', participant: '123@s.whatsapp.net' }, message: { videoMessage: { caption: '.sa' } } }, download: () => readFile(video), react: async () => {}, reply: async text => { responses.push(text); } };
    await cmd.run({ msg, sock, command: 'sa' });
    assert.deepEqual(uploads, ['audio', 'sticker']);
    assert.equal(relays.length, 1, responses.join('\n'));
    assert.equal(relays[0].jid, msg.chat);
    assert.ok(esStickerConSonido(relays[0].bytes));
    const audio = proto.Message.AudioMessage.decode(extraerAudio(relays[0].bytes).audio);
    assert.ok(audio.mediaKey?.length);
    assert.equal(audio.mimetype, 'audio/ogg; codecs=opus');
  } finally {
    desinstalar();
    if (oldFfmpeg === undefined) delete process.env.FFMPEG_PATH; else process.env.FFMPEG_PATH = oldFfmpeg;
    process.env.PATH = oldPath;
    await rm(dir, { recursive: true, force: true });
  }
});
