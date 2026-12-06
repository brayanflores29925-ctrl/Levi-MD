/** SPDX-License-Identifier: AGPL-3.0-only */
/**
 * Levi-MD - .limpiartmp
 * Limpieza segura de archivos temporales del bot.
 */
import { execFileSync } from "node:child_process";

export default {
  command: ["limpiartmp", "cleantmp"],
  category: "owner",
  description: "Limpia archivos temporales del bot y muestra espacio libre.",
  usage: ".limpiartmp",
  owner: true,

  async run({ msg }) {
    try {
      const antes = execFileSync("df", ["-h", "/tmp"], { encoding: "utf8" }).trim().split("\n").at(-1);

      execFileSync("sh", ["-c", "find /tmp -maxdepth 1 -type f -name 'shin-*' -delete"], {
        encoding: "utf8",
        timeout: 15000
      });

      const despues = execFileSync("df", ["-h", "/tmp"], { encoding: "utf8" }).trim().split("\n").at(-1);
      const uso = execFileSync("du", ["-sh", "/tmp"], { encoding: "utf8" }).trim();

      return msg.reply(
        "┏━▣ 🧹 *LIMPIEZA TMP*\n" +
        "┃ Antes: " + antes + "\n" +
        "┃ Después: " + despues + "\n" +
        "┃ Uso TMP: " + uso + "\n" +
        "┗━▣ Limpieza terminada."
      );
    } catch (e) {
      return msg.reply("《✧》 Falló la limpieza: " + String(e.message).slice(0, 250));
    }
  },
};
