import fs from "fs";
import path from "path";
import { fileURLToPath } from "node:url";
import { sendFicha, copiar } from "#lib/ui-kit";
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CMDS_DIR = path.resolve(__dirname, "../../cmds");
function buscarPorCategoria(catBuscada) {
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
        let enCarpeta = full.toLowerCase().includes("/" + catBuscada + "/");
        let enCategoria = cat.includes(catBuscada) || (catBuscada === "downloads" && cat.includes("download"));
        if (!enCarpeta && !enCategoria) continue;
        let mName = txt.match(/\bname:\s*["']([^"']+)["']/);
        if (mName) { encontrados.push("." + mName[1]); continue; }
        let m = txt.match(/commands?:\s*\[([^\]]+)\]/);
        if (m) {
          let names = [...m[1].matchAll(/["']([^"']+)["']/g)].map(x => x[1]);
          if (names[0]) { encontrados.push("." + names[0]); continue; }
        }
        let m2 = txt.match(/commands?:\s*["']([^"']+)["']/);
        if (m2) { encontrados.push("." + m2[1]); continue; }
        // ULTIMO RECURSO: nombre del archivo, para no saltar ninguno
        let base = path.basename(full, ".js");
        encontrados.push("." + base);
      } catch {}
    }
  }
  return [...new Set(encontrados)].sort();
}
export default {
  command: ["buscarcat", "buscarcategoria"],
  category: "main",
  description: "Buscar comandos por categoría y mostrar todos con botones Copiar.",
  async run({ msg, sock, args, usedPrefix }) {
    let cat = (args || []).join(" ").toLowerCase().trim();
    if (!cat) return msg.reply(`Escribe la categoría. Ejemplo: ${usedPrefix}buscarcat downloads`);
    if (cat === "descarga" || cat === "descargas") cat = "downloads";
    let res = buscarPorCategoria(cat);
    if (!res.length) return msg.reply("No encontré comandos para " + cat);
    return sendFicha(sock, msg.chat, {
      titulo: `Comandos de ${cat} (${res.length})`,
      filas: res.map((c, i) => [`${i + 1}`, c]),
      nota: "Toca Copiar para copiar el comando. Toca Ver todo para ver todos.",
      botones: res.map(c => copiar("📋 Copiar " + c, c)),
      quoted: msg.full || msg,
    });
  },
};
