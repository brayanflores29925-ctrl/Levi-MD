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
  codigoEmoji,
  urlEmojimix,
  getEmojiMix,
  esImagen,
  reiniciarEmojimix,
} from "../src/services/emojimix.js";
import {
  parseDuckDuckGo,
  parseBing,
  desenvuelveBing,
  buscarWeb,
} from "../src/services/busqueda-web.js";
import { mejorarLocal } from "../src/services/mejora-imagen.js";
import {
  limpiarTextoAttp,
  escaparXml,
  partirLineas,
  svgFotograma,
  generarAttp,
  VARIANTES,
} from "../src/services/attp.js";

test("emojimix usa el catálogo local y no el endpoint apagado", () => {
  reiniciarEmojimix();
  const url = urlEmojimix("😀", "😀");
  assert.match(url, /^https:\/\/www\.gstatic\.com\/android\/keyboard\/emojikitchen\//);
  assert.ok(!url.includes("vercel"));
  assert.equal(urlEmojimix("🦄", "🌈"), urlEmojimix("🌈", "🦄"));
  assert.equal(urlEmojimix("a", "b"), null);
  assert.equal(urlEmojimix("a", "😀"), null);
  assert.equal(urlEmojimix("😀", "b"), null);
});

test("emojimix codifica emojis compuestos por varios puntos de código", () => {
  assert.equal(codigoEmoji("☕"), "2615");
  assert.equal(codigoEmoji("❤️"), "2764-fe0f");
  assert.equal(codigoEmoji(""), "");
});

test("getEmojiMix descarga la mezcla solicitada con un fetch inyectado", async () => {
  const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47]), Buffer.alloc(200, 1)]);
  let vista = "";
  const buffer = await getEmojiMix("☕", "♈", {
    fetchImpl: async (url) => {
      vista = url;
      return { ok: true, arrayBuffer: async () => png };
    },
  });
  assert.match(vista, /u2615_u2648\.png/);
  assert.deepEqual(buffer, png);
  assert.equal(esImagen(Buffer.from("<html>error</html>")), false);
  assert.equal(await getEmojiMix("a", "b"), null);
});

const DDG = `<div class="result"><a rel="nofollow" class="result__a" href="//duckduckgo.com/l/?uddg=${encodeURIComponent("https://ejemplo.com/gatos")}&rut=x">Gatos</a><a class="result__snippet">Todo sobre gatos</a></div>`;
const BING = `<ol><li class="b_algo"><h2><a href="https://www.bing.com/ck/a?!&u=a1${Buffer.from("https://ejemplo.org/perros").toString("base64")}">Perros</a></h2><div class="b_caption"><p>Todo sobre perros</p></div></li></ol>`;

test("los parsers de búsqueda extraen título, URL directa y resumen", () => {
  const ddg = parseDuckDuckGo(DDG);
  assert.deepEqual(ddg[0], {
    titulo: "Gatos",
    url: "https://ejemplo.com/gatos",
    resumen: "Todo sobre gatos",
  });
  const bing = parseBing(BING);
  assert.equal(bing[0].titulo, "Perros");
  assert.equal(bing[0].url, "https://ejemplo.org/perros");
  assert.equal(bing[0].resumen, "Todo sobre perros");
});

test("desenvuelveBing deja URLs normales y no ejecuta nada", () => {
  assert.equal(desenvuelveBing("https://ejemplo.com/a?b=1"), "https://ejemplo.com/a?b=1");
  assert.equal(desenvuelveBing("basura"), "https://www.bing.com/basura");
});

test("la búsqueda descarta esquemas peligrosos", () => {
  const malo = (u) => `<a class="result__a" href="${u}">x</a>`;
  assert.deepEqual(parseDuckDuckGo(malo("javascript:alert(1)")), []);
  assert.deepEqual(parseDuckDuckGo(malo("data:text/html,<script>alert(1)</script>")), []);
  assert.deepEqual(
    parseDuckDuckGo(`<a class="result__a" href="//duckduckgo.com/l/?uddg=${encodeURIComponent("javascript:alert(1)")}">x</a>`),
    [],
  );
  assert.deepEqual(parseBing(`<li class="b_algo"><h2><a href="https://www.bing.com/ck/a?!&u=a1${Buffer.from("javascript:alert(1)").toString("base64")}">x</a></h2></li>`), []);
});

test("buscarWeb cae al proveedor alterno cuando el primero falla", async () => {
  const fallido = {
    nombre: "primero",
    url: () => "https://primero.invalid/",
    parse: () => [],
  };
  const segundo = {
    nombre: "segundo",
    url: () => "https://segundo.invalid/",
    parse: parseBing,
  };
  const res = await buscarWeb("perros", {
    proveedores: [fallido, segundo],
    fetchImpl: async (url) => ({
      ok: !url.includes("primero"),
      status: url.includes("primero") ? 202 : 200,
      text: async () => BING,
    }),
  });
  assert.equal(res.fuente, "segundo");
  assert.equal(res.resultados.length, 1);
  assert.equal(res.resultados[0].titulo, "Perros");
});

test("buscarWeb devuelve errores útiles si todos fallan", async () => {
  const res = await buscarWeb("x", {
    proveedores: [{ nombre: "uno", url: () => "https://uno.invalid", parse: () => [] }],
    fetchImpl: async () => { throw new Error("sin red"); },
  });
  assert.equal(res.fuente, null);
  assert.deepEqual(res.resultados, []);
  assert.match(res.errores[0], /sin red/);
});

test("mejora local amplía y entrega una imagen válida sin red", async () => {
  const original = await sharp({
    create: { width: 240, height: 180, channels: 3, background: { r: 10, g: 120, b: 220 } },
  }).jpeg().toBuffer();
  const mejorada = await mejorarLocal(original, { factor: 2 });
  assert.equal(mejorada.proveedor, "local");
  assert.equal(mejorada.ancho, 480);
  assert.equal(mejorada.alto, 360);
  const meta = await sharp(mejorada.buffer).metadata();
  assert.equal(meta.format, "jpeg");
  assert.ok(mejorada.buffer.length > 100);
  await assert.rejects(() => mejorarLocal(Buffer.from("no es imagen")), /No pude leer|vacía|unsupported|Input buffer/i);
});

test("attp limpia texto, escapa XML y reparte líneas", () => {
  assert.equal(limpiarTextoAttp("  hola   mundo  "), "hola mundo");
  assert.throws(() => limpiarTextoAttp("   "), /Escribe/);
  assert.equal(limpiarTextoAttp("a".repeat(400)).length, 180);
  assert.equal(escaparXml(`<b>&"'`), "&lt;b&gt;&amp;&quot;&apos;");
  assert.deepEqual(partirLineas("hola mundo", 20), ["hola mundo"]);
  assert.deepEqual(partirLineas("uno dos tres", 7), ["uno dos", "tres"]);
  assert.ok(partirLineas("a".repeat(100), 16).every((l) => l.length <= 16));
});

test("cada variante de attp dibuja un fotograma SVG distinto y seguro", () => {
  for (const variante of VARIANTES) {
    const svg = svgFotograma("Hola <mundo>", { variante, frame: 3, frames: 30 }).toString();
    assert.match(svg, /^<svg/);
    assert.match(svg, /Hola &lt;mundo&gt;/);
    assert.ok(!svg.includes("Hola <mundo>"));
    assert.match(svg, /<text/);
  }
  const quieto = svgFotograma("x", { variante: "attp", frame: 3 }).toString();
  const movido = svgFotograma("x", { variante: "attp2", frame: 3 }).toString();
  const color = svgFotograma("x", { variante: "attp3", frame: 3 }).toString();
  assert.notEqual(quieto, movido);
  assert.notEqual(quieto, color);
});

test("generarAttp produce WebP animado válido con 30 fotogramas", async () => {
  for (const variante of VARIANTES) {
    const r = await generarAttp("Hola Levi", { variante, frames: 12 });
    assert.equal(r.variante, variante);
    assert.equal(r.frames, 12);
    const meta = await sharp(r.buffer, { animated: true }).metadata();
    assert.equal(meta.format, "webp");
    assert.equal(meta.width, 512);
    assert.equal(meta.pageHeight, 512);
    assert.equal(meta.pages, 12);
    assert.equal(meta.loop, 0);
    assert.ok(r.buffer.length > 100);
  }
});

test("generarAttp admite un renderizador inyectado para pruebas rápidas", async () => {
  const imagen = await sharp({
    create: { width: 512, height: 512, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 1 } },
  }).webp().toBuffer();
  const r = await generarAttp("x", { frames: 2, renderizador: async () => imagen });
  assert.equal(r.frames, 2);
  assert.ok(r.buffer.length > 0);
});
