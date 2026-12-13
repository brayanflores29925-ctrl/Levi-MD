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
      try {
        let txt = fs.readFileSync(full, "utf-8");
        let cat = txt.match(/category:\s*["']([^"']+)["']/)?.[1] || "";
        if (!cat.toLowerCase().includes(catBuscada)) continue;
        let m = txt.match(/command:\s*\[([^\]]+)\]/);
        if (!m) continue;
        let names = [...m[1].matchAll(/["']([^"']+)["']/g)].map(x => x[1]);
        for (let n of names) {
          encontrados.push("." + n);
          if (encontrados.length >= 4) return encontrados;
        }
      } catch {}
    }
  }
  return encontrados;
}

export default {
  name: "mencion-categoria",
  before: async (msg, sock) => {
    if (!msg.text) return;
    let texto = msg.text.toLowerCase();
    let menciono = msg.mentionedJid && msg.mentionedJid.includes(sock.user.jid);
    if (!menciono) return;
    if (!texto.includes("comando")) return;

    let categorias = ["downloads", "descargas", "descarga", "anime", "stickers", "juegos", "games", "economia", "economy", "grupos", "group", "perfil", "profile", "utilidades", "gacha", "main", "principal", "navidad", "nsfw", "fun"];
    let catBuscada = categorias.find(c => texto.includes(c));
    if (!catBuscada) return;
    if (catBuscada === "descarga" || catBuscada === "descargas") catBuscada = "downloads";

    let res = buscarPorCategoria(catBuscada);
    if (!res.length) return msg.reply("No encontré comandos para " + catBuscada);

    return sendFicha(sock, msg.chat, {
      titulo: `Comandos de ${catBuscada}`,
      filas: res.map((c, i) => [`${i + 1}`, c]),
      nota: "Toca Copiar para copiar el comando.",
      botones: res.map(c => copiar("📋 Copiar " + c, c)),
      quoted: msg.full || msg,
    });
  },
};
