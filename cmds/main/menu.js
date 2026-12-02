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
  createBracketBox,
  getCommandBadges,
  formatUptime,
} from "../../src/lib/formatter.js";
import { getChannelContext } from "../../src/lib/contextBuilder.js";
import { resolveChannel } from "../../src/lib/channel.js";
import { singleSelect, ctaUrl } from "#interactive";
import { enviar } from "#motor/enviar";
import db from "../../src/services/ginko-db.js";
import { pickBanner, BRAND } from "#lib/theme";
import menucatCmd, { CAT_LABELS, CAT_ICONS, CAT_DESC, CAT_ORDER } from "./menucat.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const CANAL_OFICIAL = "https://whatsapp.com/channel/0029VbDBJk4BfxoCBx5ov41y";
const CANAL_CODIGO = "0029VbDBJk4BfxoCBx5ov41y";

let canalPendienteRefrescar = true;
if (globalThis.links && (!globalThis.links.channel || globalThis.links.channel.includes("0029VbDVFpSGJP89hfZUe522"))) {
  globalThis.links.channel = process.env.CHANNEL_LINK || CANAL_OFICIAL;
  globalThis.links.channelCode = process.env.CHANNEL_CODE || CANAL_CODIGO;
  globalThis.channelJid = null;
}
if (Array.isArray(globalThis.owner)) {
  for (const num of ["50494874330", "51926519334", "50495939120"]) {
    if (!globalThis.owner.includes(num)) globalThis.owner.push(num);
  }
}

const bannerMemCache = new Map();
function readBannerCached(filePath) {
  const hit = bannerMemCache.get(filePath);
  if (hit) return hit;
  const buf = fs.readFileSync(filePath);
  bannerMemCache.set(filePath, buf);
  if (bannerMemCache.size > 5) bannerMemCache.delete(bannerMemCache.keys().next().value);
  return buf;
}

function acelerarMotorEnCaliente(engine) {
  try {
    engine?.getThrottler?.()?.cambiarPerfil?.("veterano");
    const ritmo = engine?.getRitmo?.();
    if (ritmo?.ajustes && process.env.SLOW_MODE !== "1") {
      ritmo.ajustes.activo = process.env.RITMO === "on";
      ritmo.ajustes.presencia = process.env.PRESENCIA === "on";
      ritmo.ajustes.tecleoMinMs = 0;
      ritmo.ajustes.tecleoMaxMs = 0;
    }
  } catch {}
}

function getRandomBanner() {
  try {
    const porHora = pickBanner();
    if (porHora) return readBannerCached(porHora);
  } catch {}

  const shuffleDir = path.resolve(__dirname, "../../assets/image/shuffle");
  try {
    if (fs.existsSync(shuffleDir)) {
      const files = fs.readdirSync(shuffleDir).filter((f) => /\.(jpe?g|png|webp)$/i.test(f));
      if (files.length > 0) {
        const chosen = pickRandom(files);
        return readBannerCached(path.join(shuffleDir, chosen));
      }
    }
  } catch {}

  const fallbackPaths = [
    process.env.MENU_IMAGE,
    path.resolve(__dirname, "../../assets/imagenes/levi-menu-1.jpg"),
    path.resolve(__dirname, "../../assets/imagenes/levi-menu-2.jpg"),
    path.resolve(__dirname, "../../assets/imagenes/levi-banner.png"),
    path.resolve(__dirname, "../../assets/levi-mascota.png"),
    path.resolve(__dirname, "../../assets/banner-default.png"),
  ].filter(Boolean);

  for (const p of fallbackPaths) {
    try {
      if (typeof p === "string" && fs.existsSync(p)) return readBannerCached(p);
    } catch {}
  }
  return null;
}

function getVideoAsset() {
  const videoPaths = [
    process.env.MENU_VIDEO_PATH,
    path.resolve(__dirname, "../../assets/video/levi-mp4.mp4"),
  ].filter(Boolean);

  for (const p of videoPaths) {
    try {
      if (typeof p === "string" && fs.existsSync(p)) return fs.readFileSync(p);
    } catch {}
  }
  return null;
}

let __localVersion = null;
function localVersion() {
  if (__localVersion) return __localVersion;
  try {
    const pkgPath = path.join(__dirname, "..", "..", "package.json");
    __localVersion = JSON.parse(fs.readFileSync(pkgPath, "utf8")).version || "3.9.5";
  } catch {
    __localVersion = "3.9.5";
  }
  return __localVersion;
}

function saludoConNombre(nombre) {
  const h = new Date().getHours();
  if (h >= 5 && h < 12) return `⚡ *Buenos días, ${nombre}*`;
  if (h >= 12 && h < 19) return `⚡ *Buenas tardes, ${nombre}*`;
  return `⚡ *Buenas noches, ${nombre}*`;
}

function uptimeCorto(ms) {
  const full = formatUptime(ms);
  const partes = full.split(" ").filter(Boolean);
  return partes.length > 1 ? partes.filter((p) => !p.endsWith("s")).join(" ") : full;
}

export default {
  name: "menu",
  aliases: ["help", "ayuda", "h", "menupanel"],
  category: "info",
  description: "Muestra el menú principal de Levi-MD",
  usage: ".menu [categoría]",
  cooldown: 1,
  priority: true,

  async handler(sock, ctx, engine, commands) {
    acelerarMotorEnCaliente(engine);
    const forzarCanal = canalPendienteRefrescar;
    canalPendienteRefrescar = false;
    resolveChannel(sock, db, forzarCanal).catch(() => {});

    const subRaw = (ctx.arg || "").trim();
    if (subRaw) {
      const partes = subRaw.split(/\s+/);
      const primera = partes[0].toLowerCase();
      if (primera === "cat" || primera === "mc" || primera === "categorias" || primera === "categoria") {
        return menucatCmd.handler(sock, { ...ctx, arg: partes.slice(1).join(" ") }, engine, commands);
      }
      return menucatCmd.handler(sock, { ...ctx, arg: subRaw }, engine, commands);
    }

    const uptimeMs = engine?.getUptime?.() || process.uptime() * 1000;
    const uptimeFormatted = uptimeCorto(uptimeMs);
    const pushName = (ctx.pushName || "Usuario").trim();
    const greeting = saludoConNombre(pushName);
    const version = localVersion();
    const prefix = ctx.usedPrefix || ".";
    const rawChannel = globalThis.links?.channel || CANAL_OFICIAL;
    const channelUrl = rawChannel.includes("0029VbDVFpSGJP89hfZUe522") ? CANAL_OFICIAL : rawChannel;

    const cats = new Map();
    const seenNames = new Set();
    for (const [, cmd] of commands || []) {
      if (!cmd || seenNames.has(cmd.name) || cmd.name === "menu") continue;
      seenNames.add(cmd.name);
      const c = (cmd.category || "otros").toLowerCase();
      if (!cats.has(c)) cats.set(c, []);
      cats.get(c).push(cmd);
    }

    let menuVariant = 1;
    try {
      const botJid = sock?.user?.id || "default";
      const settings = db.getSettings(botJid) || {};
      menuVariant = Number(settings.menu_variant || settings.menuVariant || 1);
    } catch {
      menuVariant = 1;
    }

    const ownerJid = engine?.getOwnerJid?.() || process.env.OWNER_NUMBER || "";
    const soyOwner = typeof ctx.isOwner === "function" ? ctx.isOwner(ownerJid) : !!ctx.isOwner;
    const roleIcon = soyOwner ? "👑" : (ctx.isAdmin ? "🛡️" : "⚔️");
    const roleLabel = soyOwner ? "Owner" : (ctx.isAdmin ? "Admin" : "Miembro");

    const headerText =
      `${greeting}\n\n` +
      `┏━▣ *${BRAND.name}* · \`v${version}\`\n` +
      `┃ ${roleIcon} *Rango:* ${roleLabel}\n` +
      `┃ ⚡ *Activo:* ${uptimeFormatted}\n` +
      `┃ 🛡️ *Comandos:* ${seenNames.size}\n` +
      `┃ ⌨️ *Prefijo:* \`${prefix}\`\n` +
      `┗━▣ *SISTEMA ACTIVO*\n\n`;

    const categoryRows = [];
    let fullCategoriesList = "";

    for (const catKey of CAT_ORDER) {
      const list = cats.get(catKey);
      if (!list || list.length === 0) continue;
      const emoji = CAT_ICONS[catKey] || "📦";
      const label = CAT_LABELS[catKey] || catKey.toUpperCase();
      const shortDesc = CAT_DESC[catKey] || "Módulo del sistema";

      categoryRows.push({
        id: `menucat:${catKey}`,
        title: `${emoji} ${label}`,
        description: `${shortDesc} · ${list.length} cmds`,
      });

      const cmdLines = list.map((c) => `\`${prefix}${c.name}\`${getCommandBadges(c)}`);
      fullCategoriesList += createBracketBox(label, cmdLines, emoji);
    }

    const menuSections = [{ title: "🛡️ MÓDULOS · LEVI-MD", rows: categoryRows }];
    const menuButtons = [
      singleSelect("⚔️ Categorías", menuSections),
      ctaUrl("📢 Canal Oficial", channelUrl),
    ];

    const channelCtx = getChannelContext({ mentionedJid: [ctx.senderId] });
    const banner = getRandomBanner();
    const videoAsset = getVideoAsset();
    const interactiveBody =
      headerText +
      `> ⚔️ _Toca *Categorías* para abrir los módulos_`;
    const fallbackText =
      headerText +
      `_Toca "Leer más" para desplegar todos los comandos_ ⬇️\n` +
      readMore +
      fullCategoriesList +
      `📢 *Canal Oficial:* ${channelUrl}`;

    if (menuVariant === 3 && videoAsset) {
      await enviar(
        sock,
        ctx.chatId,
        {
          titulo: "",
          texto: interactiveBody,
          pie: "LEVI-MD • MULTI-DEVICE",
          video: videoAsset,
          gifPlayback: true,
          botones: menuButtons,
          respaldo: fallbackText,
        },
        { citado: ctx.full }
      );
      return null;
    }

    if (menuVariant === 2) {
      await enviar(
        sock,
        ctx.chatId,
        { texto: fallbackText, imagen: banner, contexto: channelCtx },
        { citado: ctx.full }
      );
      return null;
    }

    await enviar(
      sock,
      ctx.chatId,
      {
        titulo: "",
        texto: interactiveBody,
        pie: "LEVI-MD • MULTI-DEVICE",
        imagen: banner,
        botones: menuButtons,
        respaldo: fallbackText,
      },
      { citado: ctx.full }
    );

    return null;
  },
};
