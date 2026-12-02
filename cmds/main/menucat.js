/**
 * Levi-MD
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getCommandBadges } from "../../src/lib/formatter.js";
import { quickReply, singleSelect } from "../../src/commands/interactive.js";
import { enviar } from "#motor/enviar";
import { getChannelContext } from "../../src/lib/contextBuilder.js";
import { pickBanner } from "#lib/theme";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const CAT_LABELS = {
  info: "INFORMACIÓN",
  main: "PRINCIPAL",
  group: "GRUPOS & ADMIN",
  downloads: "DESCARGAS",
  stickers: "STICKERS",
  utils: "UTILIDADES",
  utility: "HERRAMIENTAS",
  economy: "ECONOMÍA",
  gacha: "GACHA & RPG",
  games: "JUEGOS",
  fun: "ENTRETENIMIENTO",
  anime: "ᴀɴɪᴍᴇ ɪɴᴛᴇʀᴀᴄᴄɪᴏɴᴇꜱ",
  profile: "PERFIL & RANGO",
  socket: "SUB-BOTS",
  nsfw: "ZONA +18",
  owner: "PANEL OWNER",
  otros: "EXTRAS",
};

export const CAT_ICONS = {
  info: "📊",
  main: "⚡",
  group: "🛡️",
  downloads: "📥",
  stickers: "🔥",
  utils: "⚙️",
  utility: "🔧",
  economy: "💵",
  gacha: "⚔️",
  games: "🎯",
  fun: "🎲",
  anime: "🎬",
  profile: "🎖️",
  socket: "🖥️",
  nsfw: "🔞",
  owner: "👑",
  otros: "📦",
};

export const CAT_DESC = {
  info: "Estado y diagnóstico",
  main: "Núcleo del sistema",
  group: "Moderación y control",
  downloads: "Música, videos y redes",
  stickers: "Creación al instante",
  utils: "Funciones prácticas",
  utility: "Conversores y herramientas",
  economy: "Banco, dinero y apuestas",
  gacha: "Combate y colección",
  games: "Duelos y retos",
  fun: "Dinámicas de grupo",
  anime: "Interacciones y reacciones de anime",
  profile: "Nivel y estadísticas",
  socket: "Sesiones vinculadas",
  nsfw: "Solo adultos",
  owner: "Control total",
  otros: "Comandos adicionales",
};

export const CAT_ORDER = [
  "group", "downloads", "stickers", "main", "info", "utils", "utility",
  "economy", "gacha", "games", "fun", "anime", "profile", "socket", "nsfw", "owner", "otros",
];

const bannerMemCache = new Map();
function readBannerCached(filePath) {
  const hit = bannerMemCache.get(filePath);
  if (hit) return hit;
  const buf = fs.readFileSync(filePath);
  bannerMemCache.set(filePath, buf);
  if (bannerMemCache.size > 4) bannerMemCache.delete(bannerMemCache.keys().next().value);
  return buf;
}

function getBannerBuffer() {
  try {
    const porHora = pickBanner();
    if (porHora) return readBannerCached(porHora);
  } catch {}

  const candidates = [
    process.env.MENU_IMAGE,
    path.resolve(__dirname, "../../assets/imagenes/levi-menu-1.jpg"),
    path.resolve(__dirname, "../../assets/imagenes/levi-menu-2.jpg"),
    path.resolve(__dirname, "../../assets/imagenes/levi-banner.png"),
    path.resolve(__dirname, "../../assets/banner-default.png"),
  ].filter(Boolean);

  for (const p of candidates) {
    try {
      if (typeof p === "string" && fs.existsSync(p)) return readBannerCached(p);
    } catch {}
  }
  return null;
}

function unwrapRawMessage(content) {
  let m = content;
  while (
    m?.ephemeralMessage?.message ||
    m?.viewOnceMessage?.message ||
    m?.viewOnceMessageV2?.message ||
    m?.viewOnceMessageV2Extension?.message ||
    m?.documentWithCaptionMessage?.message ||
    m?.editedMessage?.message
  ) {
    m =
      m.ephemeralMessage?.message ||
      m.viewOnceMessage?.message ||
      m.viewOnceMessageV2?.message ||
      m.viewOnceMessageV2Extension?.message ||
      m.documentWithCaptionMessage?.message ||
      m.editedMessage?.message;
  }
  return m;
}

function extractButtonIdFromRaw(rawMsg) {
  const top = rawMsg?.message;
  if (!top || top.conversation || top.extendedTextMessage) return null;

  const inner = unwrapRawMessage(top);
  if (!inner) return null;

  if (inner.buttonsResponseMessage?.selectedButtonId) {
    return inner.buttonsResponseMessage.selectedButtonId;
  }
  if (inner.templateButtonReplyMessage?.selectedId) {
    return inner.templateButtonReplyMessage.selectedId;
  }
  if (inner.listResponseMessage?.singleSelectReply?.selectedRowId) {
    return inner.listResponseMessage.singleSelectReply.selectedRowId;
  }
  const nfm = inner.interactiveResponseMessage?.nativeFlowResponseMessage;
  if (nfm?.paramsJson) {
    try {
      const parsed = JSON.parse(nfm.paramsJson);
      return (
        parsed.id ||
        parsed.selected_row_id ||
        parsed.selectedId ||
        parsed.rowId ||
        (Array.isArray(parsed.values) ? parsed.values[0] : null) ||
        null
      );
    } catch {}
  }
  return inner.interactiveResponseMessage?.body?.text || null;
}

export async function before({ msg, sock }) {
  const raw = msg?.full || msg;
  if (!raw || raw._leviDispatched || msg?.isCommands) return;

  const btnId = extractButtonIdFromRaw(raw);
  if (!btnId) return;

  const router = globalThis.__shinRouter;
  if (!router || typeof router.handle !== "function") return;

  const match = String(btnId).trim().match(/^([^\s:]+)(?:[:\s]+([\s\S]*))?$/);
  if (!match) return;

  const [, btnCmd, btnArg = ""] = match;
  const prefix = router.PREFIX || ".";
  raw._leviDispatched = true;

  await router.handle(sock, {
    key: raw.key || msg.key,
    pushName: raw.pushName || msg.pushName || "",
    messageTimestamp: raw.messageTimestamp || msg.messageTimestamp,
    _leviDispatched: true,
    message: {
      conversation: prefix + btnCmd + (btnArg ? " " + btnArg : ""),
    },
  });
}

function buildCommandLines(commands, prefix) {
  return commands.map((cmd) => {
    const badges = getCommandBadges(cmd);
    return `┃ ▸ \`${prefix}${cmd.name}\`${badges}`;
  });
}

export default {
  name: "menucat",
  aliases: ["mc", "category", "cat", "categorias", "categoria"],
  category: "info",
  description: "Muestra los módulos y comandos de una categoría",
  usage: ".menucat [categoría]",
  cooldown: 1,
  priority: true,

  async handler(sock, ctx, _engine, commands) {
    const prefix = ctx.usedPrefix || ".";
    const sub = (ctx.arg || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim();

    const cats = new Map();
    const seenNames = new Set();

    for (const [, cmd] of commands || []) {
      if (!cmd || seenNames.has(cmd.name) || cmd.name === "menu" || cmd.name === "menucat") continue;
      seenNames.add(cmd.name);
      const c = (cmd.category || "otros").toLowerCase();
      if (!cats.has(c)) cats.set(c, []);
      cats.get(c).push(cmd);
    }

    const banner = getBannerBuffer();
    const channelCtx = getChannelContext({ mentionedJid: [ctx.senderId] });

    if (!sub) {
      const categoryRows = [];
      for (const catKey of CAT_ORDER) {
        const list = cats.get(catKey);
        if (!list || list.length === 0) continue;
        const emoji = CAT_ICONS[catKey] || "📦";
        const label = CAT_LABELS[catKey] || catKey.toUpperCase();
        const desc = CAT_DESC[catKey] || "Módulo del sistema";
        categoryRows.push({
          id: `menucat:${catKey}`,
          title: `${emoji} ${label}`,
          description: `${desc} · ${list.length} cmds`,
        });
      }

      const body =
        `┏━▣ *MÓDULOS · LEVI-MD*\n` +
        `┃ 🛡️ *Categorías:* ${categoryRows.length}\n` +
        `┃ ⚡ *Comandos:* ${seenNames.size}\n` +
        `┗━▣ *PANEL DE MÓDULOS*\n\n` +
        `> ⚔️ _Selecciona una categoría abajo_`;

      const buttons = [
        singleSelect("⚔️ Categorías", [{ title: "🛡️ MÓDULOS · LEVI-MD", rows: categoryRows }]),
        quickReply("⚡ Menú Principal", "menu"),
      ];

      await enviar(
        sock,
        ctx.chatId,
        {
          titulo: "",
          texto: body,
          pie: "LEVI-MD • MULTI-DEVICE",
          imagen: banner,
          botones: buttons,
          contexto: channelCtx,
          respaldo: body,
        },
        { citado: ctx.full }
      );
      return null;
    }

    const matchedCat =
      Object.keys(CAT_LABELS).find((c) => {
        const labelNorm = CAT_LABELS[c].toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
        return c === sub || c.startsWith(sub) || sub.startsWith(c) || labelNorm.includes(sub);
      }) || sub;

    const list = cats.get(matchedCat) || [];
    if (list.length === 0) {
      const disponibles = CAT_ORDER.filter((c) => cats.has(c)).map((c) => `\`${prefix}menucat ${c}\``).join(", ");
      return `❌ Categoría *${sub}* no encontrada.\n\n> 📦 *Disponibles:* ${disponibles}`;
    }

    const emoji = CAT_ICONS[matchedCat] || "📦";
    const label = CAT_LABELS[matchedCat] || matchedCat.toUpperCase();
    const cmdLines = buildCommandLines(list, prefix);

    const body =
      `┏━▣ ${emoji} *${label}*\n` +
      cmdLines.join("\n") + "\n" +
      `┗━▣ *${list.length} comandos*`;

    const buttons = [
      quickReply("⚔️ Categorías", "menucat"),
      quickReply("⚡ Menú Principal", "menu"),
    ];

    const tieneRelay = typeof sock?.relayMessage === "function";
    await enviar(
      sock,
      ctx.chatId,
      {
        titulo: "",
        texto: body,
        pie: `LEVI-MD • ${label}`,
        imagen: tieneRelay ? banner : null,
        botones: buttons,
        contexto: channelCtx,
        respaldo: body,
      },
      { citado: ctx.full }
    );
    return null;
  },
};
