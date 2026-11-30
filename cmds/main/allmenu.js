/**
 * Levi-MD
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { pickRandom } from "#lib/random";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  readMore,
  getCommandBadges,
  formatUptime,
} from "../../src/lib/formatter.js";
import { getChannelContext } from "../../src/lib/contextBuilder.js";
import { pickBanner, BRAND } from "#lib/theme";
import { CAT_LABELS, CAT_ICONS, CAT_ORDER } from "./menucat.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function getRandomBanner() {
  try {
    const porHora = pickBanner();
    if (porHora) return fs.readFileSync(porHora);
  } catch {}

  const shuffleDir = path.resolve(__dirname, "../../assets/image/shuffle");
  try {
    if (fs.existsSync(shuffleDir)) {
      const files = fs.readdirSync(shuffleDir).filter((f) => /\.(jpe?g|png|webp)$/i.test(f));
      if (files.length > 0) {
        const chosen = pickRandom(files);
        return fs.readFileSync(path.join(shuffleDir, chosen));
      }
    }
  } catch {}

  const fallbackPaths = [
    process.env.MENU_IMAGE,
    path.resolve(__dirname, "../../assets/imagenes/levi-menu-1.jpg"),
    path.resolve(__dirname, "../../assets/imagenes/levi-menu-2.jpg"),
    path.resolve(__dirname, "../../assets/banner-default.png"),
  ].filter(Boolean);

  for (const p of fallbackPaths) {
    try {
      if (typeof p === "string" && fs.existsSync(p)) return fs.readFileSync(p);
    } catch {}
  }
  return null;
}

export default {
  name: "allmenu",
  aliases: ["fullmenu", "am", "comandos", "allcommands"],
  category: "info",
  description: "Muestra la lista completa de todos los comandos organizados por categorías",
  usage: ".allmenu",
  cooldown: 2,

  async handler(sock, ctx, engine, commands) {
    const prefix = ctx.usedPrefix || ".";
    const uptimeFormatted = formatUptime(engine?.getUptime?.() || process.uptime() * 1000);
    const channelCtx = getChannelContext({ mentionedJid: [ctx.senderId] });
    const pushName = (ctx.pushName || "Usuario").trim();

    const cats = new Map();
    const seenNames = new Set();
    for (const [, cmd] of commands || []) {
      if (!cmd || seenNames.has(cmd.name) || cmd.name === "menu") continue;
      seenNames.add(cmd.name);
      const c = (cmd.category || "otros").toLowerCase();
      if (!cats.has(c)) cats.set(c, []);
      cats.get(c).push(cmd);
    }

    const header =
      `⚡ *Catálogo Completo · ${pushName}*\n\n` +
      `┏━▣ *${BRAND.name.toUpperCase()}*\n` +
      `┃ 🛡️ *Comandos:* ${seenNames.size}\n` +
      `┃ 📦 *Módulos:* ${cats.size}\n` +
      `┃ ⚡ *Activo:* ${uptimeFormatted}\n` +
      `┃ ⌨️ *Prefijo:* \`${prefix}\`\n` +
      `┗━▣ *LISTA GENERAL*\n\n` +
      `> ⬇️ _Toca "Leer más" para desplegar todo_\n`;

    let body = "";
    for (const catKey of CAT_ORDER) {
      const list = cats.get(catKey);
      if (!list || list.length === 0) continue;
      const emoji = CAT_ICONS[catKey] || "📦";
      const label = CAT_LABELS[catKey] || catKey.toUpperCase();
      const cmdLines = list.map((c) => `┃ ▸ \`${prefix}${c.name}\`${getCommandBadges(c)}`).join("\n");
      body += `┏━▣ ${emoji} *${label}*\n${cmdLines}\n┗━▣ *${list.length} comandos*\n\n`;
    }

    const fullText = header + readMore + body + `_LEVI-MD • MULTI-DEVICE_`;
    const banner = getRandomBanner();

    if (banner) {
      await sock.sendMessage(ctx.chatId, { image: banner, caption: fullText, contextInfo: channelCtx }, { quoted: ctx.full });
      return null;
    }

    await sock.sendMessage(ctx.chatId, { text: fullText, contextInfo: channelCtx }, { quoted: ctx.full });
    return null;
  },
};
