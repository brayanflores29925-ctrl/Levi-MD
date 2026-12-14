/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "node:url";
import { sendFicha, copiar } from "#lib/ui-kit";
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CMDS_DIR = path.resolve(__dirname, "../../cmds");

const SINONIMOS = {
  admi: ["admin", "group", "grupo", "grupos"],
  admin: ["admin", "group", "grupo", "grupos"],
  administradores: ["admin", "group"],
  grupo: ["group", "grupo", "grupos"],
  grupos: ["group", "grupo", "grupos"],
  descarga: ["downloads", "download"],
  descargas: ["downloads", "download"],
  descarga: ["downloads", "download"],
  musica: ["downloads", "music"],
  juego: ["games", "juegos"],
  juegos: ["games", "juegos"],
  economia: ["economy", "economia"],
  perfil: ["profile", "perfil"],
  utilidades: ["utils", "utilidades", "utilities"],
  principal: ["main", "principal"],
  creador: ["owner", "creator", "creador"],
  divertido: ["fun", "diversión", "diversion"],
  diversion: ["fun", "diversión"],
};

function todosLosNombres(txt) {
  let out = [];
  let mName = txt.match(/\bname:\s*["']([^"']+)["']/);
  if (mName) out.push(mName[1]);
  let mAlias = txt.match(/\baliases:\s*\[([^\]]+)\]/);
  if (mAlias) out.push(...[...mAlias[1].matchAll(/["']([^"']+)["']/g)].map(x => x[1]));
  let mCmd = txt.match(/\bcommands?:\s*\[([^\]]+)\]/);
  if (mCmd) out.push(...[...mCmd[1].matchAll(/["']([^"']+)["']/g)].map(x => x[1]));
  let mCmd2 = txt.match(/\bcommands?:\s*["']([^"']+)["']/);
  if (mCmd2) out.push(mCmd2[1]);
  return [...new Set(out)];
}

function coincide(txt, cat, full, q) {
  q = q.toLowerCase();
  let carpeta = full.toLowerCase();
  let texto = txt.toLowerCase();
  if (cat.includes(q) || q.includes(cat) && cat.length >= 3) return true;
  if (carpeta.includes("/" + q)) return true;
  if (texto.includes("category") && texto.includes(q)) return true;
  let syn = SINONIMOS[q] || [];
  for (let s of syn) {
    if (cat.includes(s) || carpeta.includes("/" + s)) return true;
  }
  // Si q es prefijo de la categoría, ej: admi -> admin
  if (cat.startsWith(q) || q.startsWith(cat.slice(0, 3))) return true;
  return false;
}

function buscar(q) {
  let encontrados = [];
  let stack = [CMDS_DIR];
  while (stack.length) {
    let dir = stack.pop();
    if (!fs.existsSync(dir)) continue;
    for (let e of fs.readdirSync(dir, { withFileTypes: true })) {
      let full = path.join(dir, e.name);
      if (e.isDirectory()) { stack.push(full); continue; }
      if (!e.name.endsWith(".js")) continue;
      if (full.includes("buscar-categoria") || full.includes("mencion-categoria")) continue;
      try {
        let txt = fs.readFileSync(full, "utf-8");
        let cat = (txt.match(/category:\s*["']([^"']+)["']/)?.[1] || "").toLowerCase();
        if (!coincide(txt, cat, full, q)) continue;
        let names = todosLosNombres(txt);
        if (!names.length) names = [path.basename(full, ".js")];
        for (let n of names) encontrados.push("." + n);
      } catch {}
    }
  }
  return [...new Set(encontrados)].sort();
}

export default {
  command: ["buscarcat", "buscarcategoria", "buscar", "buscat"],
  category: "main",
  description: "Buscar comandos por palabra, categoría o sinónimo y mostrar todos con Copiar.",
  async run({ msg, sock, args, usedPrefix }) {
    let q = (args || []).join(" ").toLowerCase().trim();
    if (!q) return msg.reply(`Escribe qué buscar. Ej: ${usedPrefix}buscarcat downloads | ${usedPrefix}buscarcat anime | ${usedPrefix}buscarcat admin | ${usedPrefix}buscarcat admi`);
    let res = buscar(q);
    if (!res.length) return msg.reply("No encontré comandos para " + q + ". Probá con: downloads, anime, admin, grupos, stickers, juegos, economia, gacha, perfil, nsfw");
    return sendFicha(sock, msg.chat, {
      titulo: `Comandos de ${q} (${res.length})`,
      filas: res.map((c, i) => [`${i + 1}`, c]),
      nota: "Toca Copiar para copiar el comando. Toca Ver todo para ver todos.",
      botones: res.map(c => copiar("📋 Copiar " + c, c)),
      quoted: msg.full || msg,
    });
  },
};
