/**
 * Levi-MD - base Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
// Administración del bot (12 comandos):
// admin_set, activar, desactivar, setlang, settimezone,
// backup, restore, logs, version, plugins, enable, disable

import fs from "node:fs";
import path from "node:path";
import db from "../../src/services/ginko-db.js";
import { getDatabase } from "#db";
import { botJid } from "#serialize";
import { esOwner, soloDigitos } from "#lib/owner-check";
import { loadExtraOwners, ownerNumber } from "#lib/owners";
import { isLiteMode } from "#lib/lite-mode";
import {
  setBotPaused,
  isBotPaused,
  isValidTimeZone,
  getBotTimeZone,
  setBotTimeZone,
  getBotLang,
  setBotLang,
  setCommandDisabled,
  getDisabledCommands,
  crearRespaldoConfig,
  listarRespaldosConfig,
  restaurarRespaldoConfig,
  redactarSecretos,
} from "#lib/scheduler";
import { state } from "#lib/theme";

const SUPPORTED_LANGS = new Set(["es", "en", "pt", "fr"]);

const GROUP_FEATURE_MAP = Object.freeze({
  welcome: "welcome",
  bienvenida: "welcome",
  goodbye: "goodbye",
  despedida: "goodbye",
  alerts: "alerts",
  alertas: "alerts",
  antilink: "antiLinks",
  antilinks: "antiLinks",
  antispam: "antispam",
  antipalabrotas: "antipalabrotas",
  antifoto: "antifoto",
  antivideo: "antivideo",
  antimidia: "antimidia",
  antigringo: "antigringo",
  antibot: "antibot",
  antiflood: "antiflood",
  antimencion: "antimencion",
  antiporno: "antiporno",
  adminonly: "adminonly",
  modoadmin: "adminonly",
  economy: "economy",
  economia: "economy",
  nsfw: "nsfw",
  gacha: "gacha",
});

function parseDisabledList(raw) {
  if (Array.isArray(raw)) return raw;
  try {
    const arr = JSON.parse(raw || "[]");
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

function readLatestLogLines(limit = 30) {
  const logDir = path.resolve("logs");
  if (!fs.existsSync(logDir)) return [];
  const files = fs.readdirSync(logDir)
    .filter((f) => f.endsWith(".log") || f.endsWith(".txt"))
    .map((f) => {
      const full = path.join(logDir, f);
      return { full, name: f, mtime: fs.statSync(full).mtimeMs };
    })
    .sort((a, b) => b.mtime - a.mtime);
  if (!files.length) return [];
  const content = fs.readFileSync(files[0].full, "utf8");
  const lines = content.split(/\r?\n/).filter(Boolean);
  return { file: files[0].name, lines: lines.slice(-limit).map(redactarSecretos) };
}

export default {
  command: [
    "admin_set",
    "activar",
    "desactivar",
    "setlang",
    "settimezone",
    "backup",
    "restore",
    "logs",
    "version",
    "plugins",
    "enable",
    "disable",
  ],
  category: "owner",
  description: "Panel de administración, idioma, zona horaria, respaldos, logs, versión y control de funciones.",
  usage: ".admin_set <num> · .activar [global] · .desactivar [global] · .setlang es|en|pt · .settimezone Zona · .backup · .restore · .logs [n] · .version · .plugins · .enable/.disable <función>",
  async run({ msg, sock, command, args, isAdmins, isOwner, usedPrefix, commands }) {
    const cmd = String(command || "").toLowerCase();
    const botId = botJid(sock);
    const settings = db.getSettings(botId) || {};
    const ownerOk = isOwner || esOwner({ msg, sock, config: settings });

    // ── version (público / informativo) ──────────────────────────────
    if (cmd === "version") {
      let pkg = { name: "levi-md", version: "?" };
      let baileysVer = "?";
      try { pkg = JSON.parse(fs.readFileSync(path.resolve("package.json"), "utf8")); } catch {}
      try { baileysVer = JSON.parse(fs.readFileSync(path.resolve("node_modules/baileys/package.json"), "utf8")).version || "?"; } catch {}
      const rssMb = Math.round(process.memoryUsage().rss / 1024 / 1024);
      const router = globalThis.__shinRouter;
      const totalCmds = router?.countUnique?.() || (commands ? new Set([...commands.values()].map((c) => c.name)).size : 0);
      return msg.reply(
        `📦 *Versión del bot*\n\n` +
        `• *Bot:* ${pkg.name || "levi-md"} v${pkg.version}\n` +
        `• *Perfil:* ${isLiteMode() ? "LITE ⚡" : "Estándar"}\n` +
        `• *Node.js:* ${process.version}\n` +
        `• *Baileys:* ${baileysVer}\n` +
        `• *Comandos:* ${totalCmds}\n` +
        `• *RAM (RSS):* ${rssMb} MB\n` +
        `• *Idioma:* \`${getBotLang()}\` · *Zona:* \`${getBotTimeZone()}\`\n` +
        `• *Estado global:* ${isBotPaused() ? "Pausado ⏸️" : "Activo 🟢"}`,
      );
    }

    // ── plugins (lista por categoría) ────────────────────────────────
    if (cmd === "plugins") {
      if (!ownerOk && !isAdmins) return msg.reply(state("onlyOwner"));
      const router = globalThis.__shinRouter;
      const list = router?.commandList?.() || (commands ? [...new Set(commands.values())] : []);
      const filtro = (args[0] || "").toLowerCase();
      const disabledGlobal = new Set(getDisabledCommands());
      const byCat = new Map();
      for (const c of list) {
        const cat = String(c.category || "otros").toLowerCase();
        if (filtro && !cat.includes(filtro) && !String(c.name || "").includes(filtro)) continue;
        if (!byCat.has(cat)) byCat.set(cat, []);
        byCat.get(cat).push(c.name + (disabledGlobal.has(c.name) ? " (off)" : ""));
      }
      if (!byCat.size) return msg.reply(`No encontré plugins/comandos que coincidan con \`${filtro}\`.`);
      const sections = [...byCat.entries()]
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([cat, names]) => {
          const sorted = [...new Set(names)].sort();
          if (filtro) return `*${cat.toUpperCase()} (${sorted.length})*\n${sorted.map((n) => `\`${n}\``).join(", ")}`;
          return `• *${cat}*: ${sorted.length} comandos`;
        });
      return msg.reply(
        `🧩 *Plugins cargados (${list.length} únicos)*\n` +
        (disabledGlobal.size ? `_Deshabilitados globalmente: ${[...disabledGlobal].join(", ")}_\n` : "") +
        `\n${sections.join("\n")}\n\n` +
        `_Detalle por categoría: *${usedPrefix}plugins group*_`,
      );
    }

    // ── activar / desactivar (grupo para admins, global para dueño) ──
    if (cmd === "activar" || cmd === "desactivar") {
      const scope = (args[0] || "").toLowerCase();
      const turningOn = cmd === "activar";
      if (scope === "global" || !msg.isGroup) {
        if (!ownerOk) return msg.reply(state("onlyOwner"));
        setBotPaused(!turningOn);
        return msg.reply(
          turningOn
            ? "🟢 *Bot reactivado globalmente.*"
            : `⏸️ *Bot pausado globalmente.* Solo el dueño puede reactivarlo con *${usedPrefix}activar global*.`,
        );
      }
      if (!isAdmins && !ownerOk) return msg.reply(state("onlyAdmin"));
      db.setChat(msg.chat, "isBanned", turningOn ? 0 : 1);
      return msg.reply(
        turningOn
          ? "🟢 *Bot activado en este grupo.*"
          : `⏸️ *Bot desactivado en este grupo.* Usa *${usedPrefix}activar* para reanudarlo.`,
      );
    }

    // ── enable / disable (funciones de grupo o comandos) ─────────────
    if (cmd === "enable" || cmd === "disable") {
      const target = (args[0] || "").toLowerCase().trim();
      const scope = (args[1] || "").toLowerCase().trim();
      const turningOn = cmd === "enable";
      if (!target) {
        return msg.reply(
          `⚙️ *Activar / desactivar funciones o comandos*\n\n` +
          `• *Grupo:* *${usedPrefix}${cmd} <función>* (ej. \`antifoto\`, \`welcome\`, \`antilink\`, \`antiflood\`, \`adminonly\`)\n` +
          `• *Comando en grupo:* *${usedPrefix}${cmd} <comando>*\n` +
          `• *Comando global (dueño):* *${usedPrefix}${cmd} <comando> global*`,
        );
      }
      if (scope === "global") {
        if (!ownerOk) return msg.reply(state("onlyOwner"));
        if (["enable", "disable", "activar", "desactivar"].includes(target)) {
          return msg.reply("⚠️ No puedes deshabilitar los comandos de control.");
        }
        setCommandDisabled(target, !turningOn);
        return msg.reply(
          turningOn
            ? `🟢 Comando \`${target}\` *habilitado globalmente*.`
            : `⚪ Comando \`${target}\` *deshabilitado globalmente*.`,
        );
      }
      if (msg.isGroup && GROUP_FEATURE_MAP[target]) {
        if (!isAdmins && !ownerOk) return msg.reply(state("onlyAdmin"));
        const col = GROUP_FEATURE_MAP[target];
        db.setChat(msg.chat, col, turningOn ? 1 : 0);
        return msg.reply(`⚙️ Función *${target}* ${turningOn ? "*activada* 🟢" : "*desactivada* ⚪"} en este grupo.`);
      }
      if (msg.isGroup) {
        if (!isAdmins && !ownerOk) return msg.reply(state("onlyAdmin"));
        if (["enable", "disable", "activar", "desactivar"].includes(target)) {
          return msg.reply("⚠️ No puedes deshabilitar los comandos de control.");
        }
        const chat = db.getChat(msg.chat) || {};
        const cur = new Set(parseDisabledList(chat.disabledCmds));
        if (turningOn) cur.delete(target);
        else cur.add(target);
        db.setChat(msg.chat, "disabledCmds", [...cur]);
        return msg.reply(
          turningOn
            ? `🟢 Comando \`${target}\` *habilitado* en este grupo.`
            : `⚪ Comando \`${target}\` *deshabilitado* en este grupo.`,
        );
      }
      if (!ownerOk) return msg.reply(state("onlyOwner"));
      setCommandDisabled(target, !turningOn);
      return msg.reply(
        turningOn
          ? `🟢 Comando \`${target}\` *habilitado globalmente*.`
          : `⚪ Comando \`${target}\` *deshabilitado globalmente*.`,
      );
    }

    // ── setlang (grupo: admin; global/privado: dueño) ────────────────
    if (cmd === "setlang") {
      const lang = (args[0] || "").toLowerCase().trim();
      const scope = (args[1] || "").toLowerCase().trim();
      if (!SUPPORTED_LANGS.has(lang)) {
        return msg.reply(
          `🌐 *Idioma del bot*\n` +
          `Actual: \`${msg.isGroup ? (db.getChat(msg.chat)?.lang || getBotLang()) : getBotLang()}\`\n` +
          `Disponibles: \`es\`, \`en\`, \`pt\`, \`fr\`\n` +
          `Uso: *${usedPrefix}setlang es* (o *${usedPrefix}setlang es global*)`,
        );
      }
      if (msg.isGroup && scope !== "global") {
        if (!isAdmins && !ownerOk) return msg.reply(state("onlyAdmin"));
        db.setChat(msg.chat, "lang", lang);
        return msg.reply(`🌐 Idioma de este grupo guardado: *${lang}*.`);
      }
      if (!ownerOk) return msg.reply(state("onlyOwner"));
      setBotLang(lang);
      if (botId) db.setSettings(botId, "lang", lang);
      return msg.reply(`🌐 Idioma global del bot guardado: *${lang}*.`);
    }

    // ── settimezone (grupo: admin; global/privado: dueño) ────────────
    if (cmd === "settimezone") {
      const tz = (args[0] || "").trim();
      const scope = (args[1] || "").toLowerCase().trim();
      if (!tz || !isValidTimeZone(tz)) {
        const cur = msg.isGroup ? (db.getChat(msg.chat)?.timezone || getBotTimeZone()) : getBotTimeZone();
        return msg.reply(
          `🕒 *Zona horaria*\n` +
          `Actual: \`${cur}\`\n` +
          `Ejemplos válidos:\n` +
          `• \`America/Tegucigalpa\` (Honduras)\n` +
          `• \`America/Mexico_City\` (México)\n` +
          `• \`America/Bogota\` (Colombia)\n` +
          `• \`America/Lima\` (Perú)\n` +
          `• \`America/Argentina/Buenos_Aires\`\n` +
          `• \`Europe/Madrid\`\n\n` +
          `Uso: *${usedPrefix}settimezone America/Tegucigalpa* (añade \`global\` para todo el bot)`,
        );
      }
      if (msg.isGroup && scope !== "global") {
        if (!isAdmins && !ownerOk) return msg.reply(state("onlyAdmin"));
        db.setChat(msg.chat, "timezone", tz);
        return msg.reply(`🕒 Zona horaria de este grupo actualizada a \`${tz}\`.`);
      }
      if (!ownerOk) return msg.reply(state("onlyOwner"));
      setBotTimeZone(tz);
      if (botId) db.setSettings(botId, "timezone", tz);
      return msg.reply(`🕒 Zona horaria global actualizada a \`${tz}\`.`);
    }

    // ── Los siguientes son estrictamente solo dueño ──────────────────
    if (!ownerOk) return msg.reply(state("onlyOwner"));

    // ── admin_set (definir dueño principal persistente sin editar .env) ──
    if (cmd === "admin_set") {
      const input = msg.mentionedJid?.[0] || msg.quoted?.sender || args.join(" ").trim();
      const num = ownerNumber(input) || soloDigitos(input);
      if (!num || num.length < 8 || num.length > 15) {
        const cur = getDatabase().settings.get("owner_jid") || settings.owner || process.env.OWNER_NUMBER || "(no definido)";
        return msg.reply(
          `👑 *Configurar administrador / dueño principal*\n` +
          `Actual: \`${soloDigitos(cur) ? "+" + soloDigitos(cur) : cur}\`\n` +
          `Dueños activos en memoria: ${(globalThis.owner || []).map((n) => `+${n}`).join(", ") || "(ninguno)"}\n\n` +
          `Uso: *${usedPrefix}admin_set +50495939120* o menciona al usuario.`,
        );
      }
      const nuevoJid = `${num}@s.whatsapp.net`;
      getDatabase().settings.set("owner_jid", nuevoJid);
      if (botId) db.setSettings(botId, "owner", nuevoJid);
      loadExtraOwners(sock);
      return msg.reply(
        `👑 *Dueño principal actualizado*\n` +
        `• Número: *+${num}*\n` +
        `• Persistido en SQLite (\`owner_jid\` y \`g_settings.owner\`).\n` +
        `_Ya tiene acceso completo incluso tras reiniciar._`,
      );
    }

    // ── backup (exporta configuración JSON segura — SIN sesiones/tokens) ──
    if (cmd === "backup") {
      const { filename, fullPath, counts } = crearRespaldoConfig();
      const buffer = fs.readFileSync(fullPath);
      await sock.sendMessage(
        msg.chat,
        {
          document: buffer,
          fileName: filename,
          mimetype: "application/json",
          caption: `💾 *Respaldo de configuración creado*\n• Archivo: \`data/backups/${filename}\`\n• Ajustes: ${counts.settings} · Bot: ${counts.g_settings} · Grupos: ${counts.g_chats}\n_Nota: por seguridad NO incluye credenciales de WhatsApp ni tokens de .env._`,
        },
        { quoted: msg },
      );
      return;
    }

    // ── restore (restaura desde data/backups/<archivo> validado) ─────
    if (cmd === "restore") {
      try {
        const arg0 = (args[0] || "").trim();
        if (!arg0 || arg0.toLowerCase() === "listar" || arg0.toLowerCase() === "list") {
          const files = listarRespaldosConfig().slice(0, 10);
          return msg.reply(
            `♻️ *Restaurar respaldo*\n` +
            `Uso: *${usedPrefix}restore <archivo>*\n` +
            (files.length
              ? `\nDisponibles en \`data/backups/\`:\n${files.map((f) => `• \`${f}\``).join("\n")}`
              : "\n_No hay respaldos guardados todavía. Crea uno con " + usedPrefix + "backup._"),
          );
        }
        const res = restaurarRespaldoConfig(arg0);
        if (!res.ok) return msg.reply(`❌ No se pudo restaurar: ${res.motivo}`);
        loadExtraOwners(sock);
        return msg.reply(
          `✅ *Respaldo restaurado:* \`${res.filename}\`\n` +
          `• Ajustes: *${res.restored.settings}*\n` +
          `• Config bot: *${res.restored.g_settings}*\n` +
          `• Grupos: *${res.restored.g_chats}*`,
        );
      } catch (e) {
        return msg.reply(state("error", { detail: e?.message || "archivo JSON inválido" }));
      }
    }

    // ── logs (últimas líneas redactando secretos) ────────────────────
    if (cmd === "logs") {
      const n = Math.max(5, Math.min(60, parseInt(args[0], 10) || 25));
      const res = readLatestLogLines(n);
      if (!res?.lines?.length) {
        return msg.reply("📭 No encontré archivos de log en `logs/`.");
      }
      const body = res.lines.join("\n").slice(-3500);
      return msg.reply(`📄 *Últimas ${res.lines.length} líneas* (\`${res.file}\`)\n\n\`\`\`\n${body}\n\`\`\``);
    }
  },
};
