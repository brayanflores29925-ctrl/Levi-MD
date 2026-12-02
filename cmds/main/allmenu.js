/**
 * Levi-MD
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import {
  readMore,
  getCommandBadges,
  formatUptime,
} from "../../src/lib/formatter.js";
import { getChannelContext } from "../../src/lib/contextBuilder.js";
import { BRAND } from "#lib/theme";
import { getRandomBanner } from "#lib/menu-shared";
import { CAT_LABELS, CAT_ICONS, CAT_ORDER } from "./menucat.js";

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
