/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
// ═══════════════════════════════════════════════════════════════════
//  assets-vivos.test.js — el repositorio sólo conserva arte que se usa.
//
//  La limpieza de 3.9.5 retiró restos de Anita, vídeos/audio heredados,
//  duplicados y la cadena de SVG que nadie publicaba. Estas pruebas
//  impiden que vuelvan por una copia descuidada o que un menú empiece
//  a barajar carpetas completas otra vez.
// ═══════════════════════════════════════════════════════════════════

import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const leer = (p) => fs.readFileSync(path.join(RAIZ, p), "utf8");
const existe = (p) => fs.existsSync(path.join(RAIZ, p));

// Lista blanca de recursos versionados. Si se añade arte nuevo, hay que
// declararlo aquí y justificar su uso; si se borra, hay que quitarlo.
const VIVOS = [
  "assets/avatar-default.png",
  "assets/banner-default.png",
  "assets/bocchi-banner.png",
  "assets/data/emojimix.json.gz",
  "assets/imagenes/levi-avatar.jpg",
  "assets/imagenes/levi-banner.png",
  "assets/imagenes/levi-menu-1.jpg",
  "assets/imagenes/levi-menu-2.jpg",
  "assets/imagenes/levi-menu-3.jpg",
  "assets/levi-card.jpg",
  "assets/levi-mascota.png",
  "assets/rioku-chibi-card.jpg",
  "assets/rioku-chibi.png",
  "docs/assets/datos.json",
  "docs/assets/levi-anim.svg",
  "docs/assets/logo.svg",
  "docs/assets/visitas.svg",
  "media/audio-cover.jpg",
  "media/banners/banner-day.jpg",
  "media/banners/banner-night.jpg",
  "media/covers/levi-cover-1.jpg",
  "media/covers/levi-cover-2.jpg",
  "media/covers/levi-cover-3.jpg",
];

function archivosDe(dir) {
  const base = path.join(RAIZ, dir);
  if (!fs.existsSync(base)) return [];
  const out = [];
  for (const e of fs.readdirSync(base, { withFileTypes: true })) {
    const rel = `${dir}/${e.name}`;
    if (e.isDirectory()) out.push(...archivosDe(rel));
    else out.push(rel);
  }
  return out;
}

test("no queda arte heredado de Anita ni salidas generadas sin uso", () => {
  for (const dir of ["assets", "media", "docs/assets"]) {
    for (const rel of archivosDe(dir)) {
      assert.ok(VIVOS.includes(rel), `recurso sin uso declarado: ${rel}`);
      assert.doesNotMatch(rel, /anita|levi-perfil|shin-mp4|audio-cover-(mono|pastel)/i);
    }
  }
});

test("los menús no vuelven a barajar carpetas completas", () => {
  for (const rel of ["src/lib/menu-shared.js", "cmds/main/menu.js", "cmds/main/allmenu.js", "cmds/main/menucat.js"]) {
    const src = leer(rel);
    assert.doesNotMatch(src, /readdirSync\([^\n]*assets|assets\/(menus|image\/shuffle|image\/anita|video\/anita|audio\/anita)\/[^"']*"/i);
  }
  const compartido = leer("src/lib/menu-shared.js");
  for (const rel of VIVOS.filter((p) => p.startsWith("assets/imagenes/levi-menu") || p === "assets/imagenes/levi-banner.png")) {
    assert.ok(compartido.includes(rel), `el menú debe declarar ${rel}`);
  }
});

test("el arte declarado existe y no es un duplicado muerto", () => {
  for (const rel of VIVOS) assert.ok(existe(rel), `falta ${rel}`);
  // `levi-cover-1` y `audio-cover` son la misma imagen: la primera es la
  // galería que rota `.play`; la segunda, el respaldo de siempre.
  assert.deepEqual(
    fs.readFileSync(path.join(RAIZ, "media/audio-cover.jpg")),
    fs.readFileSync(path.join(RAIZ, "media/covers/levi-cover-1.jpg")),
  );
});

test("la release ya no regenera arte que no se publica", () => {
  const pkg = JSON.parse(leer("package.json"));
  assert.equal(pkg.scripts["docs:pastel"], undefined);
  const publicar = leer("scripts/publicar.mjs");
  assert.doesNotMatch(publicar, /build_pastel|build_perfil|preparar_arte/);
  const readme = leer("README.md");
  assert.doesNotMatch(readme, /docs\/assets\/(pastel|perfil|arte)\//);
});

test("la versión y el conector de la documentación son los reales", () => {
  const pkg = JSON.parse(leer("package.json"));
  const datos = JSON.parse(leer("docs/assets/datos.json"));
  assert.equal(datos.version, pkg.version);
  assert.equal(datos.baileys, pkg.dependencies.baileys.split("@").pop());
  const baileys = pkg.dependencies.baileys.split("@").pop();
  assert.ok(
    leer("README.md").includes(`baileys-${baileys.replace(/-/g, "--")}-`),
    "el README debe declarar la versión de Baileys",
  );
  const animado = leer("docs/assets/levi-anim.svg");
  assert.match(animado, new RegExp(`${datos.comandos} comandos`));
  assert.match(
    animado,
    new RegExp(`${datos.pruebas}/${datos.pruebasTotal} pruebas`),
    "la cabecera animada debe anunciar la última suite",
  );
});

test("GEMINI_KEY está documentada y el watchdog usa la sesión del motor", () => {
  assert.match(leer(".env.example"), /GEMINI_KEY/);
  assert.match(leer("src/services/watchdog.js"), /typeof engine\.getSesion === "function"/);
});
