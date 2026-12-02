/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
// ═══════════════════════════════════════════════════════════════════
//  catalogo-readme.test.js — El catálogo publicado no se queda viejo.
//
//  El catálogo del README se genera desde el propio bot con
//  `npm run docs:catalogo` (la lista sale de loadCommands(); no se
//  escribe a mano). Esta prueba vigila que:
//
//   1. El README anuncie exactamente los comandos que carga el bot.
//   2. No vuelva a entrar ninguna página HTML de presentación.
//   3. Los requisitos, la licencia y las cifras sean los reales.
// ═══════════════════════════════════════════════════════════════════

import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const README = path.join(RAIZ, "README.md");
const LEE = (p) => fs.readFileSync(p, "utf8");

/**
 * La lista de comandos tal y como la ve el bot (sin repetir alias).
 * Se pide a un proceso aparte para no romper el canal del runner con
 * las importaciones dinámicas del cargador.
 */
function catalogoDelBot() {
  const programa = `
    import fs from "node:fs";
    import { loadCommands } from "#commands";
    const vistos = new Set();
    const lista = [];
    for (const cmd of (await loadCommands()).values()) {
      if (!cmd || vistos.has(cmd.file)) continue;
      vistos.add(cmd.file);
      lista.push({ n: cmd.name, cat: cmd.category || "utils" });
    }
    fs.writeFileSync(process.env.SHIN_CATALOGO, JSON.stringify(lista));
  `;
  const salida = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "shin-catalogo-")), "comandos.json");
  const r = spawnSync(process.execPath, ["--input-type=module", "-e", programa], {
    cwd: RAIZ,
    encoding: "utf8",
    timeout: 120_000,
    env: { ...process.env, SHIN_CATALOGO: salida },
  });
  assert.equal(r.status, 0, `no pude cargar los comandos del bot:\n${r.stderr}`);
  assert.ok(fs.existsSync(salida), `el bot no dejó el catálogo:\n${r.stdout}`);
  return JSON.parse(fs.readFileSync(salida, "utf8"));
}

function catalogoDelReadme(readme) {
  const inicio = readme.indexOf("<!-- CATALOGO:INICIO -->");
  const fin = readme.indexOf("<!-- CATALOGO:FIN -->");
  assert.ok(inicio !== -1 && fin > inicio, "el README perdió los marcadores del catálogo");
  const bloque = readme.slice(inicio, fin);
  return [...bloque.matchAll(/^\| `\.([a-z0-9_]+)`/gim)].map((m) => m[1]);
}

test("el catálogo del README está al día con los comandos del bot", async () => {
  const delBot = catalogoDelBot().map((c) => c.n).sort();
  const enReadme = catalogoDelReadme(LEE(README)).sort();

  const faltan = delBot.filter((n) => !enReadme.includes(n));
  const sobran = enReadme.filter((n) => !delBot.includes(n));

  assert.deepEqual(faltan, [], "hay comandos que NO están en el README: " + faltan.join(", ") + " → ejecuta: npm run docs:catalogo");
  assert.deepEqual(sobran, [], "el README anuncia comandos que ya no existen: " + sobran.join(", ") + " → ejecuta: npm run docs:catalogo");
  assert.equal(enReadme.length, delBot.length, "el número de comandos del README no coincide con el del bot");
});

test("no queda ninguna página HTML de presentación en docs/", () => {
  assert.ok(!fs.existsSync(path.join(RAIZ, "docs", "web", "index.html")), "docs/web/index.html volvió a entrar: el HTML ya no se publica");
  assert.ok(!fs.existsSync(path.join(RAIZ, "docs", "web", "plantilla.html")), "docs/web/plantilla.html volvió a entrar: el HTML ya no se publica");
});

test("el README no miente con los requisitos ni con la licencia", () => {
  const readme = LEE(README);
  const pkg = JSON.parse(LEE(path.join(RAIZ, "package.json")));

  const minimo = (pkg.engines?.node || "").replace(/[^0-9.]/g, "").replace(/\.0$/, "");
  assert.ok(minimo, "el package.json no declara engines.node");
  assert.ok(readme.includes(minimo), `el README no menciona la versión mínima de Node que exige el repo (${minimo})`);
  assert.ok(readme.includes("AGPL-3.0"), "el README no menciona la licencia AGPL-3.0");
  assert.match(pkg.license, /AGPL-3\.0/, "el package.json debería declarar AGPL-3.0-only");
});

test("el README anuncia las cifras reales de comandos y pruebas", () => {
  const readme = LEE(README);
  const resumen = JSON.parse(LEE(path.join(RAIZ, "test", "resumen-suite.json")));
  const archivos = fs.readdirSync(path.join(RAIZ, "test")).filter((f) => f.endsWith(".test.js"));

  assert.ok(
    readme.includes(`${resumen.pasan}/${resumen.total} pruebas`) || readme.includes(`pruebas-${resumen.pasan}%2F${resumen.total}`),
    "el README no anuncia el resultado real de la última suite → npm run docs:catalogo"
  );
  assert.ok(
    readme.includes(`${archivos.length} archivos`),
    `el README no menciona los ${archivos.length} archivos de prueba reales → npm run docs:catalogo`
  );
});
