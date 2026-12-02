/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
// Utilidades compartidas para .menu, .allmenu, .menucat y .setmenu.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { pickRandom } from "#lib/random";
import { pickBanner } from "#lib/theme";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "../..");

export const CAT_LABELS = {
  info: "INFORMACIÓN",
  main: "PRINCIPAL",
  utils: "UTILIDADES",
  utility: "HERRAMIENTAS",
  downloads: "DESCARGAS",
  anime: "ᴀɴɪᴍᴇ ɪɴᴛᴇʀᴀᴄᴄɪᴏɴᴇꜱ",
  stickers: "STICKERS",
  economy: "ECONOMÍA",
  games: "JUEGOS",
  fun: "DIVERSIÓN",
  gacha: "GACHA & RPG",
  group: "GRUPOS & ADMIN",
  profile: "PERFIL",
  socket: "SOCKETS & BOTS",
  nsfw: "NSFW +18",
  owner: "CREADOR / OWNER",
  otros: "OTROS",
};

export const CAT_ICONS = {
  info: "ℹ️",
  main: "⭐",
  utils: "🔧",
  utility: "🛠️",
  downloads: "📥",
  anime: "🎬",
  stickers: "🎨",
  economy: "💰",
  games: "🎮",
  fun: "🎉",
  gacha: "🎰",
  group: "👥",
  profile: "👤",
  socket: "🔌",
  nsfw: "🔞",
  owner: "👑",
  otros: "📁",
};

export const CAT_ORDER = [
  "info", "main", "downloads", "stickers", "anime", "utils", "utility",
  "economy", "gacha", "games", "fun", "group", "profile", "socket", "nsfw", "owner", "otros",
];

let _cachedVersion = null;
export function localVersion() {
  if (_cachedVersion) return _cachedVersion;
  try {
    _cachedVersion = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, "package.json"), "utf8")).version || "3.9.5";
  } catch {
    _cachedVersion = "3.9.5";
  }
  return _cachedVersion;
}

export function collectCategories(commands, { exclude = ["menu"] } = {}) {
  const skip = new Set(exclude);
  const cats = new Map();
  const seenNames = new Set();
  let pluginCount = 0;
  let caseCount = 0;

  for (const [, cmd] of commands || []) {
    if (!cmd || seenNames.has(cmd.name) || skip.has(cmd.name)) continue;
    seenNames.add(cmd.name);
    const c = (cmd.category || "otros").toLowerCase();
    if (!cats.has(c)) cats.set(c, []);
    cats.get(c).push(cmd);
    if (typeof cmd.handler === "function") pluginCount++;
    else caseCount++;
  }

  return { cats, seenNames, pluginCount, caseCount, totalCommands: pluginCount + caseCount };
}

// Arte canónico de los menús. Antes se leían carpetas enteras (`assets/menus`,
// `assets/image/shuffle` y la raíz de `assets/`), así que cualquier imagen
// heredada que alguien dejara ahí podía acabar enviada por `.menu`. Ahora la
// lista es explícita: si un archivo no está aquí, el bot no lo manda.
const MENU_IMAGES = [
  "assets/imagenes/levi-menu-1.jpg",
  "assets/imagenes/levi-menu-2.jpg",
  "assets/imagenes/levi-menu-3.jpg",
  "assets/imagenes/levi-banner.png",
  "assets/levi-mascota.png",
  "assets/banner-default.png",
];

function leerPrimero(rutas) {
  for (const p of rutas) {
    try {
      if (typeof p === "string" && fs.existsSync(p)) return fs.readFileSync(p);
    } catch {}
  }
  return null;
}

export function getRandomBanner({ useHourly = true } = {}) {
  // `media/banners/` sigue siendo la vía para personalizar: theme.js la lee
  // dinámicamente por hora. Si no hay nada, se usa sólo arte canónico.
  if (useHourly) {
    try {
      const porHora = pickBanner();
      if (porHora) return fs.readFileSync(porHora);
    } catch {}
  }

  const personalizada = process.env.MENU_IMAGE;
  if (personalizada) {
    const imagen = leerPrimero([personalizada]);
    if (imagen) return imagen;
  }

  const disponibles = MENU_IMAGES
    .map((rel) => path.join(ROOT_DIR, rel))
    .filter((p) => fs.existsSync(p));
  return leerPrimero([pickRandom(disponibles)]);
}

export function getRandomMenuImage() {
  return getRandomBanner({ useHourly: false });
}

export function getVideoAsset() {
  return leerPrimero([
    process.env.MENU_VIDEO_PATH,
    path.join(ROOT_DIR, "assets/video/levi-mp4.mp4"),
  ]);
}
