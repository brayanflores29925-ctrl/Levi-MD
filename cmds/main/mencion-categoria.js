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
  grupo: ["group", "grupo", "grupos"],
  grupos: ["group", "grupo", "grupos"],
  descarga: ["downloads", "download"],
  descargas: ["downloads", "download"],
  juego: ["games", "juegos"],
  juegos: ["games", "juegos"],
};
function todosLosNombres(txt) {
  let out = [];
  let mName = txt.match(/\bname:\s*["']([^"']+)["']/);
  if (mName) out.push(mName[1]);
  let mAlias = txt.match(/\baliases:\s*\[([^\]]+)\]/);
  if (mAlias) out.push(...[...mAlias[1].matchAll(/["']([^"']+)["']/g)].map(x => x[1]));
  let mCmd = txt.match(/\bcommands?:\s*\[([^\]]+)\]/);
  if (mCmd) out.push(...[...mCmd[1].matchAll(/["']([^"']+)["']/g)].map(x => x[1]));
  return [...new Set(out)];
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
        let ok = cat.includes(q) || full.toLowerCase().includes("/" + q) || (SINONIMOS[q] || []).some(s => cat.includes(s) || full.toLowerCase().includes("/" + s)) || cat.startsWith(q);
        if (!ok) continue;
        let names = todosLosNombres(txt);
        if (!names.length) names = [path.basename(full, ".js")];
        for (let n of names) encontrados.push("." + n);
      } catch {}
    }
  }
  return [...new Set(encontrados)].sort();
}
// Hook `before` REAL: el cargador solo registra el export nombrado `before`
// (src/commands/loader.js: `typeof mod.before === "function"`). Antes esto
// vivía dentro del `default export`, así que el cargador lo veía como un
// comando sin run/handler y el hook NUNCA se ejecutaba: mencionar al bot y
// pedir comandos de una categoría no hacía nada.
export const before = async (msg, sock) => {
    if (!msg.text) return;
    let texto = msg.text.toLowerCase();
    let menciono = msg.mentionedJid && msg.mentionedJid.includes(sock.user.jid);
    if (!menciono) return;
    if (!texto.includes("comando")) return;
    let palabras = texto.replace(/[^a-z0-9 ]/g, " ").split(" ").filter(w => w.length >= 3 && w !== "comando" && w !== "comandos" && w !== "bot" && w !== "cual" && w !== "dime" && w !== "dame");
    let q = palabras[palabras.length - 1] || "";
    if (!q) return msg.reply("¿De qué categoría? Ej: descarga, anime, admin, stickers");
    let res = buscar(q);
    if (!res.length) return msg.reply("No encontré comandos para " + q);
    return sendFicha(sock, msg.chat, {
      titulo: `Comandos de ${q} (${res.length})`,
      filas: res.map((c, i) => [`${i + 1}`, c]),
      nota: "Toca Copiar para copiar el comando. Toca Ver todo para ver todos.",
      botones: res.map(c => copiar("📋 Copiar " + c, c)),
      quoted: msg.full || msg,
    });
};
