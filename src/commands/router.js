/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
// ═══════════════════════════════════════════════════════════════════
//  router.js — Router de comandos
//  Pipeline: mensaje → reacciones sorteo → serializar →
//            middlewares before (incluye media sin caption) →
//            prefijo dinámico → bloqueos/estado → cooldown →
//            permisos → handler
//  Todo envío pasa por la cola anti-ban del engine.
// ═══════════════════════════════════════════════════════════════════

import log from "#logger";
import { loadCommands, reloadCommand } from "#commands";
import { serializeMessage, botJid as resolveBotJid } from "#serialize";
import { buildCommandContext, findMediaKey } from "./context.js";
import createCooldown from "#cooldown";
import checkPermissions from "#permissions";
import { parseButtonResponse } from "#interactive";
import { esRespuestaInteractiva } from "#lib/interactive-response";
import { mantenerEscribiendo, cerrarPresenciaTrasEnvio } from "#lib/menu-kit/presencia";
import { esOwner } from "#lib/owner-check";
import {
  isLocallyBlocked,
  isBotPaused,
  isCommandDisabled,
  registrarReaccionSorteo,
} from "#lib/scheduler";
import db from "../services/ginko-db.js";

export const BOT_PREFIXES = process.env.BOT_PREFIX
  ? (process.env.BOT_PREFIX.includes(",")
      ? process.env.BOT_PREFIX.split(",").map((p) => p.trim()).filter(Boolean)
      : [process.env.BOT_PREFIX.trim()].filter(Boolean))
  : [".", "/", "#", "!"];

export const BOT_PREFIX = BOT_PREFIXES[0] || ".";

const selfModeCache = new Map();
function isSelfMode(sock) {
  const now = Date.now();
  const id = resolveBotJid(sock) || 'main';
  const cached = selfModeCache.get(id);
  if (cached && now - cached.ts < 15000) return cached.value;
  let value = false;
  try {
    if (id && id !== 'main') {
      const settings = db.getSettings(id) || {};
      value = !!Number(settings.self) || settings.self === true;
    } else if (id) {
      const settings = db.getSettings(id) || {};
      value = !!Number(settings.self) || settings.self === true;
    }
  } catch {}
  selfModeCache.set(id, { value, ts: now });
  return value;
}

let prefixCache = { value: null, noPrefix: false, ts: 0, botId: "" };
export function invalidatePrefixCache() {
  prefixCache = { value: null, noPrefix: false, ts: 0, botId: "" };
  selfModeCache.clear();
}

/**
 * Prefijos activos para esta cuenta: si el dueño los cambió con `.setprefix`,
 * se respetan en tiempo real (incluido `noprefix` = 1). Si no, usa BOT_PREFIXES.
 */
function getActivePrefixes(sock) {
  const id = resolveBotJid(sock);
  const now = Date.now();
  if (id && prefixCache.botId === id && now - prefixCache.ts < 5000 && prefixCache.value) {
    return prefixCache;
  }
  let list = BOT_PREFIXES;
  let noPrefix = false;
  try {
    if (id) {
      const settings = db.getSettings(id) || {};
      const stored = settings.prefix;
      if (stored === 1 || stored === "1") {
        noPrefix = true;
        list = BOT_PREFIXES;
      } else if (Array.isArray(stored) && stored.length > 0) {
        const clean = stored.map((p) => String(p || "").trim()).filter(Boolean);
        if (clean.length) list = clean;
      } else if (typeof stored === "string" && stored.trim() && stored.trim() !== "[]") {
        list = [stored.trim()];
      }
    }
  } catch {}
  prefixCache = { value: list, noPrefix, ts: now, botId: id };
  return prefixCache;
}

const ALWAYS_ALLOWED_WHEN_OFF = new Set(["bot", "activar", "desactivar"]);
const ALWAYS_ALLOWED_WHEN_DISABLED = new Set(["enable", "disable", "activar", "desactivar"]);

function parseDisabledList(raw) {
  if (Array.isArray(raw)) return raw;
  try {
    const parsed = JSON.parse(raw || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function createRouter(engine, opts) {
  opts = opts || {};
  const cooldown = createCooldown(opts.cooldown);
  let commands = null;

  async function init() {
    commands = await loadCommands();
    log.success("Router listo — prefijos [" + BOT_PREFIXES.join(" ") + "], " + countUnique() + " comandos únicos");
  }

  function countUnique() {
    if (!commands) return 0;
    const seen = new Set();
    for (const [, cmd] of commands) seen.add(cmd.name);
    return seen.size;
  }

  function getCommand(name) {
    if (!commands) return null;
    return commands.get(name) || null;
  }

  function commandList() {
    if (!commands) return [];
    const seen = new Set();
    const out = [];
    for (const [, cmd] of commands) {
      if (!seen.has(cmd.name)) { seen.add(cmd.name); out.push(cmd); }
    }
    return out;
  }

  async function reload(name) {
    if (!name) {
      commands = await loadCommands({ bustCache: true });
      return true;
    }
    return reloadCommand(name, commands);
  }

  /**
   * Ejecuta hooks before() registrados (antilink, antistatus, moderacion, afk...).
   * Reutiliza el resultado en `ctx._facts` para no recalcular groupMetadata/isAdmin
   * dos veces en el mismo mensaje.
   */
  async function runBefores(sock, ctx) {
    if (!commands?.befores?.length) return;
    const built = await buildCommandContext(sock, ctx, engine, { commandName: ctx.commandName });
    const { msg, groupMetadata, participants, isAdmins, isBotAdmins, isOwner } = built;

    for (const hook of commands.befores) {
      try {
        await hook.fn({ msg, sock, groupMetadata, participants, isAdmins, isBotAdmins, isOwner });
      } catch (err) {
        log.error(`Hook before (${hook.name}): ` + (err.message || err));
      }
    }
  }

  /**
   * Punto de entrada para cada mensaje entrante.
   */
  async function handle(sock, msg, lecturaInteractivaHecha = false) {
    try {
      const chatRaw = msg?.key?.remoteJid || "";
      if (chatRaw === "status@broadcast") return;

      // Estados dentro de grupos (Baileys 7.2+). Llegan como un mensaje del
      // grupo marcado con `isGroupStatus`, así que no los filtra el corte de
      // `status@broadcast`: si no se paran aquí, el texto del estado se
      // procesa como si alguien lo hubiera escrito y puede disparar comandos.
      if (msg?.isGroupStatus || msg?.statusKind === "group") return;

      // Capturar reacciones ✅ / 🎉 para sorteos activos (!sorteio / !giveaway)
      if (msg?.message?.reactionMessage) {
        const ctxRx = serializeMessage(msg, sock);
        try { registrarReaccionSorteo(msg, ctxRx.senderId); } catch {}
        return;
      }

      const respuestaInteractiva = !lecturaInteractivaHecha && esRespuestaInteractiva(msg);
      if (respuestaInteractiva && !msg?.key?.fromMe && msg?.key?.id && chatRaw && process.env.READ_RECEIPTS !== "0" && typeof sock.readMessages === "function") {
        try { Promise.resolve(sock.readMessages([msg.key])).catch(() => {}); } catch {}
      }
      // Respuesta de botón (clic en un botón interactivo)
      const btnId = parseButtonResponse(msg);
      if (btnId) {
        const [btnCmdRaw, ...btnArgs] = String(btnId).trim().split(":");
        const btnArg = btnArgs.join(" ");
        const active = getActivePrefixes(sock);
        const prefList = active.value.length ? active.value : BOT_PREFIXES;
        const yaTienePrefijo = prefList.some((p) => p && btnCmdRaw.startsWith(p));
        const textoVirtual =
          (yaTienePrefijo ? btnCmdRaw : (prefList[0] || BOT_PREFIX) + btnCmdRaw) + (btnArg ? " " + btnArg : "");
        const virtualMsg = {
          ...msg,
          message: { conversation: textoVirtual },
        };
        return handle(sock, virtualMsg, true);
      }

      const ctx = serializeMessage(msg, sock);
      if (ctx.chatId === "status@broadcast") return;

      const hasMedia = !!findMediaKey(msg?.message);
      if (!ctx.text && !hasMedia) return;

      // ── Filtro silencioso de Kanshi (antes del router de comandos) ──
      // Analiza el mensaje y, si detecta spam/scam, lo borra y aplica un strike
      // silencioso; al superar el límite, expulsa. Nunca responde al usuario.
      // Si el motor no está disponible, no bloquea nada (degradación).
      try {
        const kanshi = engine?.getKanshi?.();
        if (kanshi) {
          let grupoHabilitado = false;
          try { grupoHabilitado = db.getChat(ctx.chatId)?.kanshi === 1; } catch {}
          await kanshi.filtrarMensaje(sock, {
            chatId: ctx.chatId,
            senderId: ctx.senderId,
            texto: ctx.text,
            mensajeCrudo: msg,
            esGrupo: ctx.isGroup,
            esAdminOPropio: ctx.fromMe || ctx.isOwner?.(engine.getOwnerJid?.()),
            grupoHabilitado,
          });
        }
      } catch (e) {
        log.warn("Kanshi filtro: " + (e?.message || e));
      }

      // Detectar prefijo (dinámico desde g_settings.prefix o BOT_PREFIXES)
      const activePref = getActivePrefixes(sock);
      let usedPrefix = "";
      if (ctx.text) {
        for (const p of activePref.value) {
          if (p && ctx.text.startsWith(p)) {
            usedPrefix = p;
            break;
          }
        }
      }

      ctx.usedPrefix = usedPrefix;

      // Nombre tecleado por el usuario (normalizado). Se calcula aquí
      // porque los hooks `before` reciben `msg.command`.
      const typed = ctx.text
        ? (ctx.text.slice(usedPrefix.length).trim().split(/\s+/)[0] || "")
        : "";
      ctx.commandName = typed.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

      // Log visual en terminal para todo mensaje con texto recibido
      if (ctx.text && typeof opts.onMessage === "function") {
        try { opts.onMessage(ctx, usedPrefix); } catch {}
      }

      // ── Ejecutar middlewares 'before' (incluye media sin caption para antifoto/antivideo/antimidia/mute) ──
      await runBefores(sock, ctx);

      // Si no tiene texto, ya cumplió moderación de multimedia
      if (!ctx.text) return;

      // Resolver dueño (usando facts si ya se calcularon + esOwner unificado)
      const ownerJid = engine?.getOwnerJid?.();
      const isOwnerUser =
        !!ctx._facts?.isOwner ||
        (ctx.isOwner ? !!ctx.isOwner(ownerJid) : false) ||
        esOwner({
          msg: { key: ctx.key || msg.key || {}, sender: ctx.senderId, senderPn: ctx.senderPn, senderLid: ctx.senderLid },
          sock,
          senderId: ctx.senderId,
          extra: ownerJid ? [ownerJid] : [],
        });

      // Usuario bloqueado localmente con !block (nunca bloquea al dueño)
      if (!isOwnerUser && !ctx.fromMe && isLocallyBlocked(ctx.senderId)) return;

      // Si está en self mode (solo dueño), rechazar a cualquiera que no sea el owner
      if (isSelfMode(sock) && !isOwnerUser && !ctx.fromMe) return;

      // Si no tiene prefijo y no está activo el modo noprefix, no procesar como comando
      if (!usedPrefix && !activePref.noPrefix) return;

      // fromMe = mensaje del dueno de esta cuenta, se permite. El bucle se evita porque el bot no se responde a si mismo con prefijo.

      const raw = ctx.text.slice(usedPrefix.length).trim();
      if (!raw) return;

      const cmd = getCommand(ctx.commandName);
      if (!cmd) return;

      // Bot pausado globalmente (/desactivar global): solo el dueño puede reactivarlo
      if (isBotPaused() && !(isOwnerUser && ALWAYS_ALLOWED_WHEN_OFF.has(cmd.name))) {
        return;
      }

      // Comprobaciones por grupo (bot off / adminonly / comandos deshabilitados)
      if (ctx.isGroup) {
        let chatData = null;
        try { chatData = db.getChat(ctx.chatId); } catch {}
        if (chatData) {
          const groupOff = chatData.isBanned === 1 || chatData.isBanned === true;
          if (groupOff && !ALWAYS_ALLOWED_WHEN_OFF.has(cmd.name)) {
            return;
          }
          const modoAdminActivo =
            chatData.adminonly === 1 || chatData.adminonly === true;

          if (modoAdminActivo && !isOwnerUser) {
            let isGroupAdmin = !!ctx._facts?.isAdmins;

            if (!ctx._facts) {
              try {
                const facts = await buildCommandContext(sock, ctx, engine);
                isGroupAdmin = !!facts.isAdmins;
              } catch (error) {
                log.warn("Modo admin: no se pudieron verificar permisos.");
                return;
              }
            }

            if (!isGroupAdmin) return;
          }
          if (!ALWAYS_ALLOWED_WHEN_DISABLED.has(cmd.name) && !isOwnerUser) {
            const disabledHere = parseDisabledList(chatData.disabledCmds);
            if (disabledHere.includes(cmd.name) || disabledHere.includes(ctx.commandName)) {
              return;
            }
          }
        }
      }

      // Comando deshabilitado globalmente (!disable <cmd>)
      if (!ALWAYS_ALLOWED_WHEN_DISABLED.has(cmd.name) && !isOwnerUser) {
        if (isCommandDisabled(cmd.name) || isCommandDisabled(ctx.commandName)) {
          return;
        }
      }

      // Doble palomita azul: el usuario ve que el bot leyó su comando.
      if (!lecturaInteractivaHecha && !respuestaInteractiva && !ctx.fromMe && process.env.READ_RECEIPTS !== "0" && typeof sock.readMessages === "function") {
        try { sock.readMessages([msg.key]).catch(() => {}); } catch {}
      }

      // Cooldown / antispam (el dueño nunca queda silenciado al probar comandos)
      if (cooldown.check({ senderId: ctx.senderId, cmd, text: ctx.text, isOwner: isOwnerUser })) return;

      // Permisos
      const denied = await checkPermissions(sock, ctx, cmd, engine);
      if (denied) {
        await sock.sendMessage(ctx.chatId, { text: denied }, { quoted: msg });
        return;
      }

      // Ejecutar
      const start = Date.now();
      const sendQueue = engine?.getSendQueue?.();
      const usePriority = !!(cmd.priority && sendQueue && typeof sendQueue.enterPriority === "function");
      if (usePriority) sendQueue.enterPriority();
      const pararPresencia = process.env.PRESENCE_TYPING !== "0" && typeof sock.sendPresenceUpdate === "function"
        ? mantenerEscribiendo(sock, ctx.chatId) : null;
      try {
        const result = await cmd.handler(sock, ctx, engine, commands);
        if (typeof result === "string" && result.length > 0) {
          await sock.sendMessage(ctx.chatId, { text: result }, { quoted: msg });
        }
        const ms = Date.now() - start;
        if (typeof opts.onCommand === "function") {
          try { opts.onCommand(ctx, cmd.name, ms); } catch {}
        } else if (ms > 1000) {
          log.gray("Comando " + cmd.name + " tardó " + ms + "ms");
        }
      } finally {
        // El bug del bot «mudo»: apagar el «escribiendo…» con la respuesta
        // aún en la cola dejaba al chat sin teclado y sin mensaje cuando la
        // cola estaba retenida (tope del warm-up, ritmo, reconexión). La
        // presencia se cierra cuando la respuesta ya salió (con techo).
        await cerrarPresenciaTrasEnvio(sock, ctx.chatId, pararPresencia, engine);
        if (usePriority) sendQueue.exitPriority();
      }
    } catch (err) {
      log.error("Router: " + (err.message || err), err);
      try {
        await sock.sendMessage(msg.key.remoteJid, { text: "⚠️ Error interno al procesar el comando." }, { _priority: true });
      } catch {}
    }
  }

  return { init, handle, reload, getCommand, commandList, countUnique, PREFIX: BOT_PREFIX, PREFIXES: BOT_PREFIXES };
}

export default createRouter;
