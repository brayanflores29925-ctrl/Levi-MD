/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
import fs from "node:fs";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
const execFileAsync = promisify(execFile);
const ROOT = path.resolve(process.cwd());
export default {
  name: "checkplay",
  aliases: ["checkyt", "testplay", "fixplay"],
  category: "owner",
  description: "Diagnostica play2: yt-dlp, node, cookies y YouTube",
  usage: ".checkplay",
  ownerOnly: true,
  async handler(sock, ctx) {
    const lines = ["🧪 *CHECKPLAY - Diagnóstico play2*"];
    let ytdlp = "yt-dlp";
    try { const { stdout } = await execFileAsync("yt-dlp", ["--version"], { timeout: 15000 }); lines.push(`✅ yt-dlp: ${stdout.trim()}`); }
    catch { lines.push("❌ yt-dlp: no encontrado"); }
    lines.push(`✅ node: ${process.version}`);
    const cookiesPath = path.join(ROOT, "cookies.txt");
    if (fs.existsSync(cookiesPath)) {
      const txt = fs.readFileSync(cookiesPath, "utf8");
      const ok = /youtube\.com|google\.com/i.test(txt);
      lines.push(ok ? `✅ cookies.txt: existe (${fs.statSync(cookiesPath).size} bytes)` : "❌ cookies.txt: existe pero no parece de YouTube");
    } else lines.push("❌ cookies.txt: NO existe - usa .subircookies");
    try {
      const { stdout } = await execFileAsync("yt-dlp", ["--cookies", cookiesPath, "--js-runtimes", "node", "--no-playlist", "-f", "best[height<=480][ext=mp4]/best", "--get-url", "https://youtu.be/N8NcQzMQN_U"], { timeout: 60000 });
      lines.push(stdout.includes("googlevideo.com") ? "✅ YouTube: OK, devuelve link de video" : "❌ YouTube: no devolvió link");
    } catch (e) {
      const msg = String(e?.stderr || e?.message || "");
      if (/Sign in to confirm/i.test(msg)) lines.push("❌ YouTube: cookies vencidas - exporta nuevas y usa .subircookies");
      else if (/Only images|js-runtimes|n challenge/i.test(msg)) lines.push("❌ YouTube: falta JS runtime / node");
      else lines.push("❌ YouTube: " + msg.slice(0, 200));
    }
    lines.push("\nSi todo ✅, .play2 tiene que funcionar. Si falla cookies, usa .subircookies.");
    return lines.join("\n");
  },
};
