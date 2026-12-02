/**
 * Levi-MD - base Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import {
  esWebpAnimado,
  webpAPng,
  webpAnimadoAMp4,
  convertirSticker,
} from "../src/services/sticker-convert.js";
import { generarAttp } from "../src/services/attp.js";

test("esWebpAnimado distingue animado de estático y de otros formatos", async () => {
  const animado = await generarAttp("hola", { frames: 4 });
  const estatico = await sharp({
    create: { width: 80, height: 60, channels: 4, background: { r: 1, g: 2, b: 3, alpha: 1 } },
  }).webp().toBuffer();
  assert.equal(esWebpAnimado(animado.buffer), true);
  assert.equal(esWebpAnimado(estatico), false);
  assert.equal(esWebpAnimado(Buffer.from("no es webp")), false);
  assert.equal(esWebpAnimado(Buffer.alloc(3)), false);
});

test("webpAPng entrega un PNG válido", async () => {
  const webp = await sharp({
    create: { width: 80, height: 60, channels: 4, background: { r: 1, g: 200, b: 30, alpha: 1 } },
  }).webp().toBuffer();
  const png = await webpAPng(webp);
  const meta = await sharp(png).metadata();
  assert.equal(meta.format, "png");
  assert.equal(meta.width, 80);
  assert.equal(meta.height, 60);
  await assert.rejects(() => webpAPng(Buffer.from("x")), /vacío|dañado/);
});

test("convertirSticker elige imagen o video según el contenido real", async () => {
  const estatico = await sharp({
    create: { width: 32, height: 24, channels: 4, background: { r: 1, g: 2, b: 3, alpha: 1 } },
  }).webp().toBuffer();
  const imagen = await convertirSticker(estatico);
  assert.equal(imagen.tipo, "image");
  assert.equal(imagen.contentType, "image/png");
  assert.equal((await sharp(imagen.buffer).metadata()).format, "png");

  const animado = await generarAttp("hola", { frames: 6 });
  const video = await convertirSticker(animado.buffer);
  assert.equal(video.tipo, "video");
  assert.equal(video.contentType, "video/mp4");
  assert.ok(video.buffer.length > 100);
  // Cabecera ISO-BMFF de MP4.
  assert.equal(video.buffer.slice(4, 8).toString(), "ftyp");
});

test("webpAnimadoAMp4 no llama a ffmpeg si no hay fotogramas", async () => {
  await assert.rejects(
    () => webpAnimadoAMp4(Buffer.alloc(64), { demux: async () => [], ffmpeg: "/bin/true" }),
    /fotogramas/,
  );
});

test("webpAnimadoAMp4 acepta demux y ejecutor inyectados", async () => {
  const frame = await sharp({
    create: { width: 512, height: 512, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 1 } },
  }).png().toBuffer();
  const fs = await import("node:fs");
  let visto = null;
  const video = await webpAnimadoAMp4(Buffer.alloc(64), {
    ffmpeg: "/bin/ffmpeg-de-mentira",
    demux: async () => [frame, frame],
    ejecutarImpl: async (bin, args, timeoutMs) => {
      visto = { bin, args, timeoutMs };
      fs.writeFileSync(args[args.length - 1], Buffer.alloc(256, 7));
    },
  });
  assert.equal(visto.bin, "/bin/ffmpeg-de-mentira");
  assert.ok(visto.args.includes("yuv420p"));
  assert.ok(visto.args.includes("+faststart"));
  assert.match(visto.args[visto.args.length - 1], /sticker\.mp4$/);
  assert.equal(visto.timeoutMs, 60000);
  assert.equal(video.length, 256);
});

test("el comando toimg entrega MP4 local al citar un sticker animado con EXIF", async () => {
  const { default: toimg } = await import("../cmds/utils/toimg.js");
  const { attachExifToWebp } = await import("../src/lib/exif.js");
  const { buffer } = await generarAttp("hola", { frames: 8 });
  const sticker = await attachExifToWebp(buffer, { packname: "Levi", author: "test" });
  const enviados = [];
  await toimg.run({
    msg: {
      chat: "1203630@g.us",
      quoted: { isAnimated: true, download: async () => sticker },
      react: async () => {},
    },
    sock: {
      sendMessage: async (_jid, contenido) => enviados.push(contenido),
      reply: async (_jid, texto) => enviados.push({ texto }),
    },
  });
  assert.equal(enviados.length, 1);
  assert.ok(enviados[0].video?.length > 100);
  assert.equal(enviados[0].video.slice(4, 8).toString(), "ftyp");
  assert.equal(enviados[0].gifPlayback, true);
});

test("el comando toimg entrega PNG local al citar un sticker estático", async () => {
  const { default: toimg } = await import("../cmds/utils/toimg.js");
  const sticker = await sharp({
    create: { width: 96, height: 96, channels: 4, background: { r: 20, g: 90, b: 180, alpha: 1 } },
  }).webp().toBuffer();
  const enviados = [];
  await toimg.run({
    msg: {
      chat: "1203630@g.us",
      quoted: { isAnimated: false, download: async () => sticker },
      react: async () => {},
    },
    sock: {
      sendMessage: async (_jid, contenido) => enviados.push(contenido),
      reply: async (_jid, texto) => enviados.push({ texto }),
    },
  });
  assert.equal(enviados.length, 1);
  assert.equal((await sharp(enviados[0].image).metadata()).format, "png");
});
