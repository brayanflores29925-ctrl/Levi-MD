/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 *
 * Integra la búsqueda de imágenes y el presupuesto de tirada del gacha
 * de Ado bot (SergioOficial/ado-bot, AGPL-3.0-only), adaptados a la
 * estructura de Levi-MD.
 */
// ═══════════════════════════════════════════════════════════════════
//  gacha-shared.js — Catálogo, personajes e imágenes del gacha.
//
//  El catálogo vive en `core/characters.json` (2.473 personajes, 124
//  series). Antes Levi no lo traía: las 18 copias de `loadCharacters`
//  acababan en `{}`, `flattenCharacters()` daba `[]` y `.rw` reventaba
//  en `Cannot read properties of undefined (reading 'id')`.
//
//  Este módulo reúne lo que necesitan esos comandos:
//   · lectura cacheada por mtime, sin lanzar si el archivo falta;
//   · lista plana y deduplicada;
//   · búsqueda de imágenes con Safebooru y Danbooru, User-Agent
//     identificado y Referer al descargar;
//   · muestras ligeras antes que originales de 3000 px;
//   · presupuesto único por tirada, descargas en paralelo y
//     proveedores que fallan apartados unos minutos.
// ═══════════════════════════════════════════════════════════════════

import fs from "node:fs";
import path from "node:path";
import log from "#logger";

/** Ruta del catálogo. `CHARACTERS_FILE` permite sacarlo del repo. */
export const CHARACTERS_FILE = process.env.CHARACTERS_FILE
  ? path.resolve(process.env.CHARACTERS_FILE)
  : path.resolve(process.cwd(), "core", "characters.json");

const numero = (nombre, porDefecto) => {
  const n = Number(process.env[nombre]);
  return Number.isFinite(n) && n > 0 ? n : porDefecto;
};

/** Presupuesto total de una tirada: búsqueda + descarga + compresión. */
export const PRESUPUESTO_GACHA = numero("GACHA_PRESUPUESTO_MS", 12_000);
const PLAZO_BUSQUEDA = numero("GACHA_BUSQUEDA_MS", 6_000);
const PLAZO_DESCARGA = numero("GACHA_DESCARGA_MS", 5_000);
const PESO_MAXIMO = numero("GACHA_PESO_MAX", 8 * 1024 * 1024);
const LADO_MAXIMO = numero("GACHA_LADO_MAX", 900);
const VIDA_CACHE = 10 * 60 * 1000;
const CASTIGO = 5 * 60 * 1000;

/**
 * Las APIs de imágenes piden identificarse. El User-Agent de un
 * navegador provoca 403 en Danbooru; con uno que diga quién llama y
 * dónde reclamar responde correctamente.
 */
const AGENTE_API = "Levi-MD/3.9 (+https://github.com/brayanflores29925-ctrl/Levi-MD)";
const AGENTE_IMAGEN =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

const cacheCatalogo = { actual: null }; // { file, mtimeMs, data }
let _avisoDado = false;
const cacheUrls = new Map(); // tag → { urls, cuando }
const castigados = new Map(); // proveedor → hasta cuándo no se le llama
let sharpPedido = null;

function traza(...partes) {
  if (String(process.env.GACHA_DEBUG ?? "") !== "1") return;
  console.log("🎴", ...partes);
}

// ── catálogo ────────────────────────────────────────────────────────────────

/**
 * Lee el catálogo de personajes. Cachea por mtime: editarlo en caliente
 * sigue funcionando. Nunca lanza: si falta o está corrupto avisa una
 * sola vez y devuelve `{}`.
 *
 * @param {string} [filePath] ruta explícita (por defecto CHARACTERS_FILE)
 * @returns {Promise<object>}
 */
export async function loadCharacters(filePath = CHARACTERS_FILE) {
  try {
    const stat = await fs.promises.stat(filePath);
    const previo = cacheCatalogo.actual;
    if (previo && previo.file === filePath && previo.mtimeMs === stat.mtimeMs) {
      return previo.data;
    }
    const data = JSON.parse(await fs.promises.readFile(filePath, "utf-8"));
    const siguiente = { file: filePath, mtimeMs: stat.mtimeMs, data };
    cacheCatalogo.actual = siguiente;
    return data;
  } catch (err) {
    if (!_avisoDado) {
      _avisoDado = true;
      const faltante = err?.code === "ENOENT";
      log.warn(
        faltante
          ? `Catálogo del gacha no encontrado en ${filePath}. Los comandos de gacha funcionarán vacíos. Ponlo ahí o define CHARACTERS_FILE en el .env.`
          : `Catálogo del gacha ilegible (${err?.message || err}). Se sigue con lista vacía.`
      );
    }
    return {};
  }
}

/**
 * Aplana `{serie: {characters:[...]}}` en una sola lista. Los ids
 * repetidos se quedan una sola vez; cada personaje conserva el nombre
 * de su serie en `serie` para no repetir la búsqueda después.
 */
export function flattenCharacters(structure) {
  const vistos = new Set();
  const salida = [];
  for (const [clave, serie] of Object.entries(structure || {})) {
    const lista = Array.isArray(serie?.characters) ? serie.characters : [];
    for (const personaje of lista) {
      const id = String(personaje?.id ?? "");
      if (!id || vistos.has(id)) continue;
      vistos.add(id);
      salida.push({ ...personaje, id, serie: serie?.name || clave });
    }
  }
  return salida;
}

/** Nombre de la serie a la que pertenece un personaje. */
export function getSeriesNameByCharacter(structure, id) {
  const buscado = String(id);
  const entrada = Object.entries(structure || {}).find(([, s]) =>
    (Array.isArray(s?.characters) ? s.characters : []).some((c) => String(c.id) === buscado)
  );
  return entrada?.[1]?.name || "Desconocido";
}

/** Da formato a un tag/normaliza un texto de búsqueda del gacha. */
export function formatTag(tag) {
  return String(tag ?? "")
    .trim()
    .toLowerCase()
    .replace(/['"]/g, "")
    .replace(/\s+/g, "_");
}

// ── búsqueda de imágenes ────────────────────────────────────────────────────

function refererDe(url) {
  if (url.includes("safebooru.org")) return "https://safebooru.org/";
  if (url.includes("danbooru.donmai.us")) return "https://danbooru.donmai.us/";
  if (url.includes("gelbooru.com")) return "https://gelbooru.com/";
  return "";
}

function esImagenValida(url) {
  return typeof url === "string" && /^https?:\/\//i.test(url) && /\.(jpe?g|png)(\?|$)/i.test(url);
}

/** Menos peso = antes: muestra, JPG y tamaño razonable primero. */
function ordenarPorPeso(candidatas) {
  const puntuar = (c) => {
    const esJpg = /\.jpe?g(\?|$)/i.test(c.url) ? 0 : 10;
    const muestra = c.muestra ? 0 : 5;
    const ancho = Number(c.ancho) || 0;
    let tamano = 0;
    if (ancho > 2500) tamano = 20;
    else if (ancho > 1600) tamano = 8;
    else if (ancho && ancho < 500) tamano = 3;
    return muestra + esJpg + tamano;
  };
  return [...candidatas].sort((a, b) => puntuar(a) - puntuar(b));
}

function queda(limite) {
  return Math.max(0, limite - Date.now());
}

function plazoDe(limite, propio) {
  return Math.max(300, Math.min(propio, queda(limite)));
}

/** Un proveedor. Devuelve candidatas o `[]`; nunca lanza. */
async function proveedor(nombre, url, limite) {
  if ((castigados.get(nombre) || 0) > Date.now()) return [];
  try {
    const res = await fetch(url, {
      headers: { "user-agent": AGENTE_API, accept: "application/json" },
      signal: AbortSignal.timeout(plazoDe(limite, PLAZO_BUSQUEDA)),
    });
    if (!res.ok) {
      if (res.status === 403 || res.status === 429) castigados.set(nombre, Date.now() + CASTIGO);
      return [];
    }
    const tipo = res.headers.get("content-type") || "";
    if (!tipo.includes("json")) return [];
    const texto = await res.text();
    if (!texto.trim()) return [];
    let json;
    try {
      json = JSON.parse(texto);
    } catch {
      return [];
    }
    const lista = Array.isArray(json) ? json : json?.post || json?.data || [];
    const candidatas = [];
    const vistos = new Set();
    for (const p of lista) {
      const original = p?.file_url || p?.large_file_url || p?.image || p?.media_asset?.variants?.[0]?.url;
      const muestra = p?.sample_url || p?.large_file_url;
      const elegida = esImagenValida(muestra) ? muestra : original;
      if (!esImagenValida(elegida) || vistos.has(elegida)) continue;
      vistos.add(elegida);
      candidatas.push({
        url: elegida,
        muestra: elegida === muestra,
        ancho: Number(p?.sample_width || p?.width || p?.image_width || 0) || 0,
        alto: Number(p?.sample_height || p?.height || p?.image_height || 0) || 0,
      });
    }
    castigados.delete(nombre);
    return candidatas;
  } catch (err) {
    if (err?.name === "TimeoutError" || err?.name === "AbortError") {
      castigados.set(nombre, Date.now() + CASTIGO);
    }
    return [];
  }
}

/**
 * Imágenes de un tag. Safebooru y Danbooru se consultan en paralelo y
 * se prefiere Safebooru si trajo algo. El resultado se cachea 10 min.
 */
export async function buscarImagenes(tag, limite = Date.now() + PLAZO_BUSQUEDA) {
  const consulta = formatTag(tag);
  if (!consulta) return [];
  const t0 = Date.now();

  const guardado = cacheUrls.get(consulta);
  if (guardado && Date.now() - guardado.cuando < VIDA_CACHE) return guardado.urls;

  const [safebooru, danbooru] = await Promise.all([
    proveedor(
      "safebooru",
      `https://safebooru.org/index.php?page=dapi&s=post&q=index&json=1&limit=100&tags=${encodeURIComponent(
        `${consulta} rating:general`
      )}`,
      limite
    ),
    proveedor(
      "danbooru",
      `https://danbooru.donmai.us/posts.json?limit=100&tags=${encodeURIComponent(`${consulta} rating:g`)}`,
      limite
    ),
  ]);

  const candidatas = ordenarPorPeso(safebooru.length ? safebooru : danbooru);
  traza(
    `buscar ${consulta}: safebooru=${safebooru.length} danbooru=${danbooru.length} ` +
      `→ ${candidatas.length} en ${Date.now() - t0}ms`
  );
  if (candidatas.length) cacheUrls.set(consulta, { urls: candidatas, cuando: Date.now() });
  return candidatas;
}

/** Baja una imagen a memoria, con Referer, tipo y tope de peso. */
export async function descargarImagen(url, limite = Date.now() + PLAZO_DESCARGA, senal = null) {
  const reloj = AbortSignal.timeout(plazoDe(limite, PLAZO_DESCARGA));
  const referer = refererDe(url);
  const res = await fetch(url, {
    headers: {
      "user-agent": AGENTE_IMAGEN,
      accept: "image/avif,image/webp,image/png,image/jpeg,*/*;q=0.8",
      ...(referer ? { referer } : {}),
    },
    signal: senal && typeof AbortSignal.any === "function" ? AbortSignal.any([reloj, senal]) : reloj,
  });

  if (!res.ok) throw new Error(`la imagen respondió ${res.status}`);
  const tipo = (res.headers.get("content-type") || "").split(";")[0].trim();
  if (tipo && !tipo.startsWith("image/")) throw new Error(`eso no era una imagen (${tipo})`);

  const largo = Number(res.headers.get("content-length") || 0);
  if (largo > PESO_MAXIMO) throw new Error("la imagen pesa demasiado");

  const buffer = Buffer.from(await res.arrayBuffer());
  if (!buffer.length) throw new Error("la imagen vino vacía");
  if (buffer.length > PESO_MAXIMO) throw new Error("la imagen pesa demasiado");

  return { buffer, tipo: tipo || "image/jpeg", url };
}

/** Comprime con sharp si está disponible y si de verdad ahorra peso. */
async function comprimir(buffer) {
  try {
    sharpPedido ||= import("sharp").then((m) => m.default).catch(() => null);
    const sharp = await sharpPedido;
    if (!sharp) return null;
    const salida = await sharp(buffer)
      .resize({ width: LADO_MAXIMO, height: LADO_MAXIMO, fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 82, mozjpeg: true })
      .toBuffer();
    return salida.length < buffer.length ? salida : null;
  } catch {
    return null;
  }
}

/** Baja hasta tres candidatas a la vez; gana la primera que llegue bien. */
async function bajarPrimera(candidatas, limite) {
  if (!candidatas.length) return null;
  const control = new AbortController();
  const tareas = candidatas.slice(0, 3).map((c) => {
    const t0 = Date.now();
    return descargarImagen(c.url, limite, control.signal).then(
      (bajada) => {
        traza(
          `  candidata ok ${(bajada.buffer.length / 1024).toFixed(0)}KB en ${Date.now() - t0}ms ` +
            `(${c.muestra ? "muestra" : "original"} ${c.ancho}px)`
        );
        control.abort();
        return bajada;
      },
      (err) => {
        if (err?.name !== "AbortError") traza(`  candidata falló en ${Date.now() - t0}ms: ${err.name}`);
        throw err;
      }
    );
  });
  try {
    return await Promise.any(tareas);
  } catch {
    return null;
  }
}

/**
 * Consigue una imagen real para un personaje dentro de un presupuesto.
 * Prueba primero el tag y luego su nombre. Devuelve
 * `{ buffer, tipo, url }` o `null`, sin lanzar.
 */
export async function imagenDe(personaje, limite = Date.now() + PRESUPUESTO_GACHA) {
  const candidatos = [personaje?.tags?.[0], personaje?.name].filter(Boolean);
  for (const tag of candidatos) {
    if (queda(limite) < 1000) break;
    const candidatas = await buscarImagenes(tag, limite);
    if (!candidatas.length) continue;
    const finales = candidatas.slice(0, 3).sort(() => Math.random() - 0.5);
    const t0 = Date.now();
    const bajada = await bajarPrimera(finales, limite);
    traza(
      `descargar ${tag}: ${bajada ? `${(bajada.buffer.length / 1024).toFixed(0)}KB` : "sin suerte"} ` +
        `en ${Date.now() - t0}ms`
    );
    if (!bajada) continue;
    const comprimida = await comprimir(bajada.buffer);
    return comprimida ? { buffer: comprimida, tipo: "image/jpeg", url: bajada.url } : bajada;
  }
  return null;
}

/**
 * Elige un personaje al azar y le consigue imagen. Si el primero no
 * tiene fotos, prueba hasta `intentos` personajes dentro del mismo
 * presupuesto. Devuelve `{ personaje, imagen }` o `null`.
 */
export async function tirarPersonaje(
  personajes = [],
  { intentos = 3, plazo = PRESUPUESTO_GACHA, azar = Math.random } = {}
) {
  if (!Array.isArray(personajes) || !personajes.length) return null;
  const limite = Date.now() + plazo;
  const yaProbados = new Set();

  for (let i = 0; i < intentos; i++) {
    if (queda(limite) < 1500) break;
    const disponibles = personajes.filter((p) => !yaProbados.has(p.id));
    if (!disponibles.length) break;
    const personaje = disponibles[Math.floor(azar() * disponibles.length)];
    if (!personaje) break;
    yaProbados.add(personaje.id);
    const imagen = await imagenDe(personaje, limite);
    if (imagen) return { personaje, imagen };
  }
  return null;
}

/** `rolls` puede venir como objeto o como JSON de una base vieja. */
export function rollsDe(chat) {
  let rolls = chat?.rolls;
  if (typeof rolls === "string") {
    try {
      rolls = JSON.parse(rolls);
    } catch {
      rolls = {};
    }
  }
  return rolls && typeof rolls === "object" && !Array.isArray(rolls) ? rolls : {};
}

/** Borra tiros caducados o ya reclamados. No persiste: lo hace el llamador. */
export function limpiarRolls(rolls, ahora = Date.now()) {
  let borrados = 0;
  for (const [msgId, roll] of Object.entries(rolls || {})) {
    // Un tiro reclamado sigue siendo útil hasta que vence su retención:
    // permite responder a quien lo cita con el nombre del dueño en vez
    // de «no hay ningún personaje». Sólo se elimina al expirar.
    const expirado = roll?.expiresAt && ahora > roll.expiresAt;
    if (expirado) {
      delete rolls[msgId];
      borrados++;
    }
  }
  return borrados;
}

/**
 * El tiro que debe reclamar `.claim` cuando no se cita nada.
 *
 * Prefiere el último registrado si sigue vivo; si la limpieza se lo
 * llevó, cae al tiro vivo más reciente del chat en vez de contestar
 * «no hay ningún personaje» habiendo uno en pantalla.
 */
export function ultimoRollVigente(rolls, preferido) {
  if (preferido && rolls?.[preferido]) return preferido;
  let mejor = null;
  let marca = -Infinity;
  for (const [msgId, roll] of Object.entries(rolls || {})) {
    const t = Number(roll?.tirado || 0);
    if (t >= marca) {
      marca = t;
      mejor = msgId;
    }
  }
  return mejor;
}

/** Limpia cachés y castigos (pruebas, recarga del catálogo o diagnóstico). */
export function reiniciarCacheGacha() {
  cacheUrls.clear();
  castigados.clear();
  cacheCatalogo.actual = null;
  _avisoDado = false;
}

export default {
  loadCharacters,
  flattenCharacters,
  getSeriesNameByCharacter,
  formatTag,
  buscarImagenes,
  descargarImagen,
  imagenDe,
  tirarPersonaje,
  rollsDe,
  limpiarRolls,
  ultimoRollVigente,
  reiniciarCacheGacha,
  CHARACTERS_FILE,
  PRESUPUESTO_GACHA,
};
