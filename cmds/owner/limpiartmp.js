/**
 * Levi-MD - .limpiartmp
 * Limpia /tmp/shin-* que llena el disco del panel
 */
import { execSync } from "node:child_process";
export default {
  command: ["limpiartmp", "cleantmp", "limpiar"],
  category: "owner",
  description: "Limpia /tmp del panel y muestra espacio libre.",
  usage: ".limpiartmp",
  owner: true,
  async run({ msg, sock, args }) {
    try {
      const antes = execSync("df -h /tmp | tail -n 1", { encoding: "utf8" }).trim();
      execSync("rm -rf /tmp/shin-* /tmp/*.mp4 /tmp/*.mp3 /tmp/*.webm /tmp/*.m4a 2>/dev/null; echo ok", { encoding: "utf8" });
      const despues = execSync("df -h /tmp | tail -n 1; du -sh /tmp 2>/dev/null", { encoding: "utf8" }).trim();
      return "┏━▣ 🧹 *LIMPIEZA TMP*\n┃ Antes: " + antes + "\n┃ Después:\n┃ " + despues.replace(/\n/g, "\n┃ ") + "\n┗━▣ Listo, ya podés bajar de nuevo";
    } catch (e) {
      return "Falló limpieza: " + String(e.message).slice(0, 300);
    }
  },
};
