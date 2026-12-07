/**
 * Levi-MD - base Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
// ═══════════════════════════════════════════════════════════════════
//  scheduler.js — Estado persistente y programador único (SQLite)
//
//  Un solo temporizador ligero (15 s, .unref()) gestiona:
//    · Anuncios recurrentes (!addads / !listads / !rmads)
//    · Sorteos interactivos (!sorteio / !giveaway + reacción ✅)
//    · Mensajes programados (!schedule)
//    · Recordatorios persistentes (!remind)
//    · Horarios programados (!horarios / !addhorapg)
//  También expone helpers puros de zona horaria, bloqueos locales,
//  comandos deshabilitados, respaldos seguros y redacción de logs.
// ═══════════════════════════════════════════════════════════════════

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { getDatabase } from "#db";
import ginkoDb from "../services/ginko-db.js";
import { mismaPersona } from "./lid.js";
import { userPart } from "./jid.js";
import log from "#logger";

export const DEFAULT_TIMEZONE = "America/Tegucigalpa";
export const BACKUP_DIR = path.resolve("data", "backups");
const BACKUP_NAME_RE = /^backup-\d{8}-\d{6}(?:-[a-f0-9]{4,8})?\.json$/;
const SECRET_KEY_RE = /(token|secret|password|passwd|cookie|apikey|api_key|private|auth|credential)/i;

export const ZONAS_COMUNES = [
  { pais: "Honduras (Tegucigalpa)", tz: "America/Tegucigalpa" },
  { pais: "México (CDMX)", tz: "America/Mexico_City" },
  { pais: "Perú (Lima)", tz: "America/Lima" },
  { pais: "Colombia (Bogotá)", tz: "America/Bogota" },
  { pais: "Argentina (Buenos Aires)", tz: "America/Argentina/Buenos_Aires" },
  { pais: "Chile (Santiago)", tz: "America/Santiago" },
  { pais: "España (Madrid)", tz: "Europe/Madrid" },
  { pais: "UTC", tz: "UTC" },
];

const KEYS = {
  ads: "levi_ads",
  giveaways: "levi_giveaways",
  schedules: "levi_schedules",
  reminders: "levi_reminders",
  horapg: "levi_horapg",
  blocklist: "levi_blocklist",
  disabledGlobal: "levi_disabled_cmds",
  timezone: "bot_timezone",
  lang: "bot_lang",
  paused: "bot_paused",
};

function settingsStore() {
  return getDatabase().settings;
}

export function readList(key) {
  try {
    const val = settingsStore().get(key);
    return Array.isArray(val) ? val : [];
  } catch {
    return [];
  }
}

export function saveList(key, list) {
  settingsStore().set(key, Array.isArray(list) ? list : []);
}

export function shortId() {
  return crypto.randomBytes(3).toString("hex");
}

/** Valida una zona horaria IANA (ej. America/Tegucigalpa). */
export function isValidTimeZone(tz) {
  const clean = String(tz || "").trim();
  if (!clean || clean.length > 64) return false;
  try {
    new Intl.DateTimeFormat("es", { timeZone: clean }).format(new Date());
    return true;
  } catch {
    return false;
  }
}

export function getBotTimeZone() {
  try {
    const saved = settingsStore().get(KEYS.timezone);
    if (saved && isValidTimeZone(saved)) return saved;
  } catch {}
  const envTz = String(process.env.BOT_TIMEZONE || process.env.TZ || "").trim();
  if (envTz && isValidTimeZone(envTz)) return envTz;
  return DEFAULT_TIMEZONE;
}

export function setBotTimeZone(tz) {
  const clean = String(tz || "").trim();
  if (!isValidTimeZone(clean)) return false;
  settingsStore().set(KEYS.timezone, clean);
  return true;
}

export function getChatTimeZone(chatId) {
  if (chatId) {
    try {
      const chat = ginkoDb.getChat(chatId);
      if (chat?.timezone && isValidTimeZone(chat.timezone)) return chat.timezone;
    } catch {}
  }
  return getBotTimeZone();
}

export function getBotLang() {
  try {
    return String(settingsStore().get(KEYS.lang) || "es");
  } catch {
    return "es";
  }
}

export function setBotLang(lang) {
  settingsStore().set(KEYS.lang, String(lang || "es").toLowerCase());
}

export function isBotPaused() {
  try {
    return !!settingsStore().get(KEYS.paused);
  } catch {
    return false;
  }
}

export function setBotPaused(flag) {
  settingsStore().set(KEYS.paused, !!flag);
}

/** Convierte texto como "30s", "15m", "2h", "1d" a milisegundos. */
export function parseDurationMs(raw, defaultUnit = "m") {
  const s = String(raw || "").trim().toLowerCase();
  const m = s.match(/^(\d+(?:\.\d+)?)\s*(s|seg|m|min|h|hr|d|dia|días|dias)?$/i);
  if (!m) return null;
  const n = Number(m[1]);
  if (!Number.isFinite(n) || n <= 0) return null;
  const u = (m[2] || defaultUnit).toLowerCase();
  if (u.startsWith("s")) return Math.round(n * 1000);
  if (u.startsWith("m")) return Math.round(n * 60_000);
  if (u.startsWith("h")) return Math.round(n * 3_600_000);
  if (u.startsWith("d")) return Math.round(n * 86_400_000);
  return null;
}

/** Formatea una duración en ms de manera legible en español. */
export function formatDuration(ms) {
  const sec = Math.max(1, Math.round(Number(ms || 0) / 1000));
  const d = Math.floor(sec / 86400);
  const h = Math.floor((sec % 86400) / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  const parts = [];
  if (d) parts.push(`${d}d`);
  if (h) parts.push(`${h}h`);
  if (m) parts.push(`${m}m`);
  if (s && !d && !h) parts.push(`${s}s`);
  return parts.join(" ") || "0s";
}

/** Parsea "HH:MM" (24h). */
export function parseHHMM(raw) {
  const m = String(raw || "").trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return null;
  return { h, min };
}

/** Partes de fecha/hora en una zona horaria IANA. */
function tzParts(date, timeZone) {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  const out = {};
  for (const p of fmt.formatToParts(date)) {
    if (p.type !== "literal") out[p.type] = Number(p.value);
  }
  return out;
}

/**
 * Devuelve el próximo timestamp UTC (ms) en que el reloj marca `HH:MM`
 * dentro de la zona horaria indicada.
 */
export function nextTimeOccurrence(hhmm, timeZone = getBotTimeZone(), nowMs = Date.now()) {
  const parsed = typeof hhmm === "string" ? parseHHMM(hhmm) : hhmm;
  if (!parsed) return null;
  const tz = isValidTimeZone(timeZone) ? timeZone : DEFAULT_TIMEZONE;

  const base = new Date(nowMs);
  const cur = tzParts(base, tz);
  // Diferencia de offset aproximada en este instante
  const asUtc = Date.UTC(cur.year, cur.month - 1, cur.day, cur.hour, cur.minute, cur.second);
  const offsetMs = asUtc - nowMs;

  let targetUtc = Date.UTC(cur.year, cur.month - 1, cur.day, parsed.h, parsed.min, 0) - offsetMs;
  if (targetUtc <= nowMs + 1000) {
    targetUtc += 86_400_000;
  }
  // Ajuste fino por si cruza cambio de horario (DST)
  const check = tzParts(new Date(targetUtc), tz);
  const diffMin = (parsed.h * 60 + parsed.min) - (check.hour * 60 + check.minute);
  if (diffMin !== 0 && Math.abs(diffMin) <= 180) {
    targetUtc += diffMin * 60_000;
  }
  return targetUtc;
}

export function formatInTimeZone(ms, timeZone = getBotTimeZone()) {
  const tz = isValidTimeZone(timeZone) ? timeZone : DEFAULT_TIMEZONE;
  return new Intl.DateTimeFormat("es", {
    timeZone: tz,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(ms));
}

// ─── Bloqueos locales ─────────────────────────────────────────────
export function getLocalBlocklist() {
  return readList(KEYS.blocklist);
}

export function isLocallyBlocked(jid) {
  const num = userPart(jid);
  if (!num) return false;
  const list = getLocalBlocklist();
  return list.some((entry) => userPart(entry) === num || mismaPersona(entry, jid));
}

export function addLocalBlock(jid) {
  const num = userPart(jid);
  if (!num) return false;
  const canon = `${num}@s.whatsapp.net`;
  const list = getLocalBlocklist();
  if (list.some((x) => userPart(x) === num)) return false;
  list.push(canon);
  saveList(KEYS.blocklist, list);
  return true;
}

export function removeLocalBlock(jid) {
  const num = userPart(jid);
  if (!num) return false;
  const list = getLocalBlocklist();
  const next = list.filter((x) => userPart(x) !== num);
  if (next.length === list.length) return false;
  saveList(KEYS.blocklist, next);
  return true;
}

// ─── Comandos deshabilitados globalmente ──────────────────────────
export function getDisabledCommands() {
  return readList(KEYS.disabledGlobal);
}

export function isCommandDisabled(cmdName) {
  const norm = String(cmdName || "").toLowerCase();
  if (!norm) return false;
  return getDisabledCommands().includes(norm);
}

export function setCommandDisabled(cmdName, disabled) {
  const norm = String(cmdName || "").toLowerCase().trim();
  if (!norm) return false;
  const list = getDisabledCommands().filter((c) => c !== norm);
  if (disabled) list.push(norm);
  saveList(KEYS.disabledGlobal, list);
  return true;
}

// ─── Anuncios recurrentes ─────────────────────────────────────────
export function getAds(chatId = null) {
  const all = readList(KEYS.ads);
  return chatId ? all.filter((a) => a.chatId === chatId) : all;
}

export function addAd({ chatId, message, intervalMs, createdBy }) {
  const all = readList(KEYS.ads);
  const item = {
    id: shortId(),
    chatId,
    message,
    intervalMs,
    nextAt: Date.now() + intervalMs,
    createdBy,
    createdAt: Date.now(),
  };
  all.push(item);
  saveList(KEYS.ads, all);
  return item;
}

export function removeAd(id, chatId = null) {
  const norm = String(id || "").trim().toLowerCase();
  const all = readList(KEYS.ads);
  const next = all.filter((a) => {
    if (a.id.toLowerCase() !== norm) return true;
    if (chatId && a.chatId !== chatId) return true;
    return false;
  });
  if (next.length === all.length) return false;
  saveList(KEYS.ads, next);
  return true;
}

// ─── Sorteos / Giveaways ──────────────────────────────────────────
export function getGiveaways(chatId = null) {
  const all = readList(KEYS.giveaways);
  return chatId ? all.filter((g) => g.chatId === chatId) : all;
}

export function addGiveaway(entry) {
  const all = readList(KEYS.giveaways);
  const item = {
    id: shortId(),
    chatId: entry.chatId,
    messageId: entry.messageId || "",
    prize: entry.prize,
    endsAt: entry.endsAt,
    winnersCount: Math.max(1, Math.min(10, Number(entry.winnersCount || 1))),
    minMsgs: Math.max(0, Number(entry.minMsgs || 0)),
    participants: [],
    createdBy: entry.createdBy || "",
    createdAt: Date.now(),
    kind: entry.kind || "sorteio",
  };
  all.push(item);
  saveList(KEYS.giveaways, all);
  return item;
}

export function joinGiveaway(giveawayId, userJid) {
  const all = readList(KEYS.giveaways);
  const g = all.find((x) => x.id.toLowerCase() === String(giveawayId || "").toLowerCase());
  if (!g) return { ok: false, motivo: "no existe" };
  if (g.minMsgs > 0) {
    const u = ginkoDb.getUser(userJid);
    const count = Number(u?.usedcommands || 0);
    if (count < g.minMsgs) {
      return { ok: false, motivo: `requiere al menos ${g.minMsgs} comandos usados (llevas ${count})` };
    }
  }
  if (!g.participants.some((p) => mismaPersona(p, userJid))) {
    g.participants.push(userJid);
    saveList(KEYS.giveaways, all);
    return { ok: true, added: true, total: g.participants.length, giveaway: g };
  }
  return { ok: true, added: false, total: g.participants.length, giveaway: g };
}

export function removeGiveaway(id, chatId = null) {
  const norm = String(id || "").trim().toLowerCase();
  const all = readList(KEYS.giveaways);
  const found = all.find((g) => g.id.toLowerCase() === norm && (!chatId || g.chatId === chatId));
  if (!found) return null;
  saveList(KEYS.giveaways, all.filter((g) => g !== found));
  return found;
}

/** Captura reacciones ✅ / 🎉 sobre un mensaje de sorteo activo. */
export function registrarReaccionSorteo(msg, senderId) {
  const rx = msg?.message?.reactionMessage;
  if (!rx?.key?.id || !senderId) return false;
  const targetId = rx.key.id;
  const emoji = String(rx.text || "").trim();
  const all = readList(KEYS.giveaways);
  const g = all.find((x) => x.messageId && x.messageId === targetId);
  if (!g) return false;

  if (!emoji) {
    const next = g.participants.filter((p) => !mismaPersona(p, senderId));
    if (next.length !== g.participants.length) {
      g.participants = next;
      saveList(KEYS.giveaways, all);
      return true;
    }
    return false;
  }

  if (!["✅", "☑️", "✔", "✔️", "🎉"].includes(emoji)) return false;
  if (g.minMsgs > 0) {
    const u = ginkoDb.getUser(senderId);
    if (Number(u?.usedcommands || 0) < g.minMsgs) return false;
  }
  if (!g.participants.some((p) => mismaPersona(p, senderId))) {
    g.participants.push(senderId);
    saveList(KEYS.giveaways, all);
    return true;
  }
  return false;
}

export function pickWinners(participants, count = 1) {
  const pool = [...new Set(participants.filter(Boolean))];
  const winners = [];
  const total = Math.min(count, pool.length);
  for (let i = 0; i < total; i++) {
    const idx = crypto.randomInt(pool.length);
    winners.push(pool.splice(idx, 1)[0]);
  }
  return winners;
}

// ─── Mensajes programados (!schedule) ─────────────────────────────
export function getSchedules(chatId = null) {
  const all = readList(KEYS.schedules);
  return chatId ? all.filter((s) => s.chatId === chatId) : all;
}

export function addSchedule({ chatId, message, sendAt, createdBy, timeZone }) {
  const all = readList(KEYS.schedules);
  const item = {
    id: shortId(),
    chatId,
    message,
    sendAt,
    timeZone: timeZone || getBotTimeZone(),
    createdBy,
    createdAt: Date.now(),
  };
  all.push(item);
  saveList(KEYS.schedules, all);
  return item;
}

export function removeSchedule(id, chatId = null) {
  const norm = String(id || "").trim().toLowerCase();
  const all = readList(KEYS.schedules);
  const next = all.filter((s) => !(s.id.toLowerCase() === norm && (!chatId || s.chatId === chatId)));
  if (next.length === all.length) return false;
  saveList(KEYS.schedules, next);
  return true;
}

// ─── Recordatorios persistentes (!remind) ─────────────────────────
export function getReminders(chatId = null) {
  const all = readList(KEYS.reminders);
  return chatId ? all.filter((r) => r.chatId === chatId) : all;
}

export function addReminder({ chatId, userJid, message, sendAt, delayLabel }) {
  const all = readList(KEYS.reminders);
  const item = {
    id: shortId(),
    chatId,
    userJid,
    message,
    sendAt,
    delayLabel: delayLabel || "",
    createdAt: Date.now(),
  };
  all.push(item);
  saveList(KEYS.reminders, all);
  return item;
}

export function removeReminder(id, chatId = null) {
  const norm = String(id || "").trim().toLowerCase();
  const all = readList(KEYS.reminders);
  const next = all.filter((r) => !(r.id.toLowerCase() === norm && (!chatId || r.chatId === chatId)));
  if (next.length === all.length) return false;
  saveList(KEYS.reminders, next);
  return true;
}

// ─── Horarios pagantes / de eventos (!horarios / !addhorapg) ──────
export function getHoraPg(chatId) {
  const all = readList(KEYS.horapg);
  return all.filter((h) => !chatId || h.chatId === chatId).sort((a, b) => a.at - b.at);
}

export function setHoraPgForChat(chatId, entries) {
  const others = readList(KEYS.horapg).filter((h) => h.chatId !== chatId);
  saveList(KEYS.horapg, [...others, ...entries]);
}

export function clearHoraPgForChat(chatId) {
  const all = readList(KEYS.horapg);
  const next = all.filter((h) => h.chatId !== chatId);
  saveList(KEYS.horapg, next);
  return all.length - next.length;
}

// ─── Respaldo y restauración seguros (sin secretos ni sesiones) ───
export function crearRespaldoConfig(baseDir = BACKUP_DIR) {
  fs.mkdirSync(baseDir, { recursive: true });
  const rawDb = getDatabase().db;

  const settingsRows = rawDb.prepare("SELECT key, value FROM settings").all();
  const safeSettings = {};
  for (const row of settingsRows) {
    if (!row?.key || SECRET_KEY_RE.test(row.key)) continue;
    try { safeSettings[row.key] = JSON.parse(row.value); }
    catch { safeSettings[row.key] = row.value; }
  }

  let gChats = [];
  let gSettings = [];
  try { gChats = rawDb.prepare("SELECT * FROM g_chats").all(); } catch {}
  try { gSettings = rawDb.prepare("SELECT * FROM g_settings").all(); } catch {}

  const now = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  const stamp = `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}-${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}${pad(now.getUTCSeconds())}`;
  const suffix = crypto.randomBytes(2).toString("hex");
  const filename = `backup-${stamp}-${suffix}.json`;
  const fullPath = path.join(baseDir, filename);

  const payload = {
    schema: 1,
    createdAt: now.toISOString(),
    bot: "Levi-MD",
    settings: safeSettings,
    g_settings: gSettings,
    g_chats: gChats,
  };
  fs.writeFileSync(fullPath, JSON.stringify(payload, null, 2) + "\n", { mode: 0o600 });
  return { filename, fullPath, counts: { settings: Object.keys(safeSettings).length, g_settings: gSettings.length, g_chats: gChats.length } };
}

export function listarRespaldosConfig(baseDir = BACKUP_DIR) {
  if (!fs.existsSync(baseDir)) return [];
  return fs
    .readdirSync(baseDir)
    .filter((f) => BACKUP_NAME_RE.test(f))
    .sort()
    .reverse();
}

export function restaurarRespaldoConfig(filename, baseDir = BACKUP_DIR) {
  const safeName = path.basename(String(filename || "").trim());
  if (!BACKUP_NAME_RE.test(safeName)) {
    return { ok: false, motivo: "nombre de respaldo no válido (usa el listado de !restore listar)" };
  }
  const fullPath = path.resolve(baseDir, safeName);
  const rootResolved = path.resolve(baseDir) + path.sep;
  if (!fullPath.startsWith(rootResolved) || !fs.existsSync(fullPath)) {
    return { ok: false, motivo: "no se encontró ese archivo de respaldo" };
  }
  const data = JSON.parse(fs.readFileSync(fullPath, "utf8"));
  if (!data || data.schema !== 1 || typeof data.settings !== "object") {
    return { ok: false, motivo: "formato de respaldo inválido" };
  }

  const dbObj = getDatabase();
  let restoredSettings = 0;
  for (const [k, v] of Object.entries(data.settings || {})) {
    if (!k || SECRET_KEY_RE.test(k)) continue;
    dbObj.settings.set(k, v);
    restoredSettings++;
  }

  let restoredChats = 0;
  if (Array.isArray(data.g_chats)) {
    const validCols = new Set(
      dbObj.db.prepare("PRAGMA table_info(g_chats)").all().map((c) => c.name)
    );
    for (const chat of data.g_chats) {
      if (!chat?.id) continue;
      for (const [col, val] of Object.entries(chat)) {
        if (col === "id" || !validCols.has(col)) continue;
        ginkoDb.setChat(chat.id, col, val);
      }
      restoredChats++;
    }
  }

  let restoredBotSettings = 0;
  if (Array.isArray(data.g_settings)) {
    const validCols = new Set(
      dbObj.db.prepare("PRAGMA table_info(g_settings)").all().map((c) => c.name)
    );
    for (const row of data.g_settings) {
      if (!row?.id) continue;
      for (const [col, val] of Object.entries(row)) {
        if (col === "id" || !validCols.has(col)) continue;
        ginkoDb.setSettings(row.id, col, val);
      }
      restoredBotSettings++;
    }
  }

  return {
    ok: true,
    filename: safeName,
    restored: { settings: restoredSettings, g_chats: restoredChats, g_settings: restoredBotSettings },
  };
}

/** Oculta posibles tokens, claves o contraseñas antes de mostrar logs. */
export function redactarSecretos(texto = "") {
  return String(texto)
    .replace(/\b(gh[opusr]_[A-Za-z0-9_]{8,})\b/g, "[REDACTADO]")
    .replace(/\b(Bearer\s+)[A-Za-z0-9._-]{10,}/gi, "$1[REDACTADO]")
    .replace(/((?:api[_-]?key|token|password|passwd|secret)\s*[=:]\s*)[^\s,&"']+/gi, "$1[REDACTADO]")
    .replace(/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g, "[CLAVE_REDACTADA]");
}

// ─── Bucle único de ejecución programada ───────────────────────────
let loopTimer = null;
let activeSock = null;
let running = false;

export async function ejecutarCicloProgramado(sock = activeSock, now = Date.now()) {
  if (!sock || running) return;
  running = true;
  try {
    // 1. Anuncios recurrentes
    const ads = readList(KEYS.ads);
    let adsChanged = false;
    for (const ad of ads) {
      if (!ad || !ad.chatId || !Number.isFinite(ad.nextAt) || ad.nextAt > now) continue;
      try {
        await sock.sendMessage(ad.chatId, { text: `📢 *Anuncio automático*\n\n${ad.message}` });
      } catch {}
      const step = Math.max(5 * 60_000, Number(ad.intervalMs) || 30 * 60_000);
      ad.nextAt = now + step;
      adsChanged = true;
    }
    if (adsChanged) saveList(KEYS.ads, ads);

    // 2. Sorteos / Giveaways vencidos
    const giveaways = readList(KEYS.giveaways);
    const keptGiveaways = [];
    let gChanged = false;
    for (const g of giveaways) {
      if (!g || !Number.isFinite(g.endsAt) || g.endsAt > now) {
        keptGiveaways.push(g);
        continue;
      }
      gChanged = true;
      try {
        const winners = pickWinners(g.participants || [], g.winnersCount || 1);
        if (!winners.length) {
          await sock.sendMessage(g.chatId, {
            text: `🎁 *Sorteo finalizado* (#${g.id})\n\n🏆 Premio: *${g.prize}*\n😕 No hubo participantes suficientes.`,
          });
        } else {
          const tags = winners.map((w, i) => `${i + 1}. @${String(w).split("@")[0].split(":")[0]}`).join("\n");
          await sock.sendMessage(g.chatId, {
            text: `🎉 *¡SORTEO FINALIZADO!* (#${g.id})\n\n🏆 *Premio:* ${g.prize}\n👥 *Participantes:* ${(g.participants || []).length}\n\n👑 *Ganador(es):*\n${tags}`,
            mentions: winners,
          });
        }
      } catch {}
    }
    if (gChanged) saveList(KEYS.giveaways, keptGiveaways);

    // 3. Mensajes programados (!schedule)
    const schedules = readList(KEYS.schedules);
    const keptSchedules = [];
    let sChanged = false;
    for (const item of schedules) {
      if (!item || !Number.isFinite(item.sendAt) || item.sendAt > now) {
        keptSchedules.push(item);
        continue;
      }
      sChanged = true;
      try {
        await sock.sendMessage(item.chatId, { text: `📅 *Mensaje programado*\n\n${item.message}` });
      } catch {}
    }
    if (sChanged) saveList(KEYS.schedules, keptSchedules);

    // 4. Recordatorios persistentes (!remind)
    const reminders = readList(KEYS.reminders);
    const keptReminders = [];
    let rChanged = false;
    for (const rem of reminders) {
      if (!rem || !Number.isFinite(rem.sendAt) || rem.sendAt > now) {
        keptReminders.push(rem);
        continue;
      }
      rChanged = true;
      try {
        const tag = rem.userJid ? `@${String(rem.userJid).split("@")[0].split(":")[0]}` : "";
        await sock.sendMessage(rem.chatId, {
          text: `⏰ *Recordatorio*${tag ? ` para ${tag}` : ""}\n\n» ${rem.message}${rem.delayLabel ? `\n\n_(programado: ${rem.delayLabel})_` : ""}`,
          ...(rem.userJid ? { mentions: [rem.userJid] } : {}),
        });
      } catch {}
    }
    if (rChanged) saveList(KEYS.reminders, keptReminders);

    // 5. Horarios pagantes / de eventos (!addhorapg)
    const horas = readList(KEYS.horapg);
    const keptHoras = [];
    let hChanged = false;
    for (const h of horas) {
      if (!h || !Number.isFinite(h.at) || h.at > now) {
        keptHoras.push(h);
        continue;
      }
      hChanged = true;
      try {
        const tz = h.timeZone || getBotTimeZone();
        const label = h.label || "Horario programado";
        await sock.sendMessage(h.chatId, {
          text: `🕒 *${label}*\n\n⏰ Es hora: *${formatInTimeZone(h.at, tz)}* (${tz})`,
        });
      } catch {}
      if (Number.isFinite(h.intervalMs) && h.intervalMs >= 60_000) {
        keptHoras.push({ ...h, at: now + h.intervalMs });
      }
    }
    if (hChanged) saveList(KEYS.horapg, keptHoras);
  } catch (err) {
    log.error("Scheduler: " + (err?.message || err));
  } finally {
    running = false;
  }
}

export function iniciarProgramador(sock, intervalMs = 15_000) {
  activeSock = sock;
  if (loopTimer) return;
  loopTimer = setInterval(() => {
    ejecutarCicloProgramado().catch(() => {});
  }, intervalMs);
  loopTimer.unref?.();
  ejecutarCicloProgramado().catch(() => {});
}

export function detenerProgramador() {
  if (loopTimer) {
    clearInterval(loopTimer);
    loopTimer = null;
  }
  activeSock = null;
}

export default {
  DEFAULT_TIMEZONE,
  ZONAS_COMUNES,
  isValidTimeZone,
  getBotTimeZone,
  setBotTimeZone,
  getBotLang,
  setBotLang,
  isBotPaused,
  setBotPaused,
  parseDurationMs,
  formatDuration,
  parseHHMM,
  nextTimeOccurrence,
  formatInTimeZone,
  getLocalBlocklist,
  isLocallyBlocked,
  addLocalBlock,
  removeLocalBlock,
  getDisabledCommands,
  isCommandDisabled,
  setCommandDisabled,
  getAds,
  addAd,
  removeAd,
  getGiveaways,
  addGiveaway,
  joinGiveaway,
  removeGiveaway,
  registrarReaccionSorteo,
  pickWinners,
  getSchedules,
  addSchedule,
  removeSchedule,
  getReminders,
  addReminder,
  removeReminder,
  getHoraPg,
  setHoraPgForChat,
  clearHoraPgForChat,
  crearRespaldoConfig,
  listarRespaldosConfig,
  restaurarRespaldoConfig,
  redactarSecretos,
  ejecutarCicloProgramado,
  iniciarProgramador,
  detenerProgramador,
};
