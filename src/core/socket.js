/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
// ═══════════════════════════════════════════════════════════════════
//  socket.js — Conexión Baileys de Shin-MD
//  Auto-limpieza de sesión corrupta + saveCreds + cola anti-ban
// ═══════════════════════════════════════════════════════════════════

import makeWASocket, {
  proto,
  Browsers, makeCacheableSignalKeyStore,
  fetchLatestBaileysVersion, jidDecode, DisconnectReason,
} from "baileys";
import { useSQLiteAuthState } from "./auth.js";
import { getCachedMeta, setCachedMeta, deleteCachedMeta } from "./metaCache.js";
import { patchGroupMetadata } from "#serialize";
import * as lid from "../lib/lid.js";
import { panelCodigo } from "../services/consola.js";
import { esLid as esJidLid } from "../lib/jid.js";
import { resolveChannel } from "../lib/channel.js";
import { analizarCortes, podarCortes } from "../lib/cortes.js";
import db from "../services/ginko-db.js";
import pino from "pino";
import fs from "fs";
import path from "path";
import NodeCache from "node-cache";
import log from "#logger";
import { instalarGuardia, normalizarContenido, normalizarNodos, asegurarContexto } from "../lib/wa-guard.js";
import { estilizar } from "#lib/theme";
import { instalar as instalarStickerSonido } from "../lib/patchStickerSonido.js";

export { getCachedMeta, setCachedMeta, deleteCachedMeta };

/**
 * B2.2 — ¿Este envío es "ligero"?
 * Reacciones, borrados y ediciones no crean un mensaje nuevo en el chat
 * (no notifican al destinatario), así que no deben gastar la cuota diaria
 * del warm-up. Sí pasan por la cola y respetan el delay anti-ban.
 * Exportada aparte para poder probarla sin abrir una sesión real.
 */
export function esEnvioLigero(content) {
  return !!(content && (content.react || content.delete || content.edit));
}

/**
 * Lo mismo, pero para lo que va por relayMessage (tarjetas nativas).
 * Un relay puede ser una edición o un borrado disfrazados de
 * protocolMessage; esos tampoco crean mensaje nuevo, así que no deben
 * gastar cuota del warm-up. Tipos del proto:
 *   REVOKE = 0 · MESSAGE_EDIT = 14
 */
export function esRelayLigero(message) {
  if (!message) return false;
  if (message.reactionMessage) return true;
  const tipo = message.protocolMessage?.type;
  return tipo === 0 || tipo === 14;
}

/**
 * Da al código de vinculación el formato que se teclea en el teléfono:
 * "ABCD1234" → "ABCD-1234". Si WhatsApp no devuelve nada, devuelve lo
 * mismo que recibió (null/undefined) para que quien llame decida.
 * @param {string|null} pair
 * @returns {string|null}
 */
export function formatearCodigoDeVinculacion(pair) {
  if (!pair) return pair;
  return (pair.match(/.{1,4}/g) || [pair]).join("-");
}

/**
 * Detecta errores de cifrado / sesión Signal recuperables re-negociando
 * PreKeys o sender-key sin necesidad de reiniciar ni desvincular el bot.
 *
 * Los fallos vistos en producción ("Bad MAC", "No Signal session",
 * "failed to encrypt pkmsg") no se arreglan reintentando el mismo envío:
 * hace falta renovar la sesión y volver a intentarlo una vez.
 */
export function esErrorDeSesionSignal(err) {
  if (!err) return false;
  const msg = String(err?.message || err || "").toLowerCase();
  return (
    msg.includes("encrypt") ||
    msg.includes("session") ||
    msg.includes("pkmsg") ||
    msg.includes("no signal") ||
    msg.includes("bad mac") ||
    msg.includes("prekey")
  );
}

/**
 * Enciende el «escribiendo…» el tiempo que tardaría una persona en escribir
 * ese texto, y lo apaga al mandar.
 *
 * Es lo único de todo el blindaje que WhatsApp dice mirar con nombre propio:
 * «si una cuenta manda mensajes continuamente sin activar el indicador de
 * escritura, puede ser una señal de abuso». Cuesta 0 recursos (no gasta cuota)
 * y es lo que más separa a un bot de una persona.
 *
 * Si el servidor no lo admite, el mensaje sale igual: esto es ritmo, no un
 * requisito para mandar.
 *
 * @param {object} sock
 * @param {string} jid
 * @param {number} largo del texto que se va a mandar
 * @param {object} ritmo de `crearRitmo`
 */
async function teclear(sock, jid, largo, ritmo) {
  if (typeof sock.sendPresenceUpdate !== "function" || !largo) return;
  // Los canales y las listas de difusión no tienen «escribiendo».
  if (typeof jid === "string" && (jid.endsWith("@newsletter") || jid.endsWith("@broadcast"))) return;
  try {
    await sock.sendPresenceUpdate("composing", jid);
    await new Promise((r) => setTimeout(r, ritmo.planDeTecleo(largo).ms));
  } catch {
    // sin tecleo se manda igual
  }
}

/** Apaga el «escribiendo…» sin esperar: si falla, da igual. */
function dejarDeTeclear(sock, jid) {
  if (typeof sock.sendPresenceUpdate !== "function") return;
  try {
    Promise.resolve(sock.sendPresenceUpdate("paused", jid)).catch(() => {});
  } catch {
    /* nada */
  }
}

export function connectSocket(engine, opts) {
  // Andamio experimental: WhatsApp todavía no expone el campo 134 de los
  // stickers con sonido en el proto de Baileys. Se instala una sola vez y
  // sólo cambia el tráfico de esos stickers; el resto viaja igual.
  if (instalarStickerSonido(proto)) {
    log.info("Stickers con sonido: soporte experimental activo");
  } else {
    log.warn("Stickers con sonido: no se pudo activar el soporte");
  }

  opts = opts || {};
  const sessionDir = opts.sessionDir || "./Sessions/Owner";
  const pairingNumber = opts.pairingNumber || "";
  const pairingMethod = opts.pairingMethod || "";

  // Costuras para pruebas: permiten sustituir la fábrica de socket y la
  // consulta de versión (que sale a internet). En producción no se pasan
  // y todo usa Baileys de verdad. Sin esto, probar la vinculación exigía
  // una cuenta real y una red.
  const deps = opts.deps || {};
  const crearSocket = deps.makeSocket || makeWASocket;
  const obtenerVersion = deps.fetchVersion || fetchLatestBaileysVersion;
  // WhatsApp necesita un momento antes de aceptar la petición del código.
  // Configurable para que los tests no esperen 3 segundos reales.
  const pairingDelayMs = opts.pairingDelayMs ?? 3000;
  const onMessage = opts.onMessage || null;
  const onReady = opts.onReady || null;
  const watchdog = opts.watchdog || null;
  const health = engine.getHealth();

  let sock = null;
  // Funciones crudas de Baileys por socket. Un envío pedido sobre un socket
  // que acaba de caer se ejecuta (cuando vuelve la red) sobre el socket
  // vigente: la respuesta a un comando no se pierde por llegar tarde.
  const crudosPorSocket = new WeakMap();
  let retries = 0;
  let isRestarting = false;
  let reconnectTimer = null;
  let pairingTimer = null;
  // Apagado pedido por el motor. La desconexión llega por eventos y puede
  // quedar a medias (saveCreds es async): sin esta bandera, un close que
  // termina DESPUÉS del shutdown volvía a programar un socket nuevo.
  let apagado = false;
  let restartStreak = 0;
  let lastRestartAt = 0;
  let patientWarned = false;
  let avisoSinNumero = false;
  const MAX_RETRIES = 15;
  const msgStore = new Map();
  // Tope reducido para servidores de 2 GB de RAM (y sin guardar Buffers pesados)
  const SMAX = 200;
  const SK = "__sent__:";

  function mensajeLigeroParaStore(c, r) {
    if (r?.message) return r.message;
    if (!c || typeof c !== "object") return {};
    if (Buffer.isBuffer(c.audio) || Buffer.isBuffer(c.video) || Buffer.isBuffer(c.image) || Buffer.isBuffer(c.document) || Buffer.isBuffer(c.sticker)) {
      return { conversation: typeof c.caption === "string" ? c.caption : "" };
    }
    return c;
  }

  const msgRetryCounterCache = new NodeCache({ stdTTL: 3600, checkperiod: 600, useClones: false });

  function scheduleReconnect(delayMs) {
    if (apagado) return;
    if (reconnectTimer) clearTimeout(reconnectTimer);
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      if (apagado) return;
      start();
    }, delayMs);
    if (typeof reconnectTimer.unref === "function") reconnectTimer.unref();
  }

  function remove(s) {
    if (reconnectTimer) { clearTimeout(reconnectTimer); reconnectTimer = null; }
    if (pairingTimer) { clearTimeout(pairingTimer); pairingTimer = null; }
    if (!s) return;
    try { s.ev.removeAllListeners(); } catch {}
    try { s.ws?.close(); } catch {}
    try { s.end?.(new Error("replaced")); } catch {}
    try { s.msgRetryCounterCache?.close(); } catch {}
    try { s._signalKeyCache?.close(); } catch {}
  }

  if (typeof engine.onShutdown === "function") {
    engine.onShutdown(() => {
      apagado = true;
      if (reconnectTimer) { clearTimeout(reconnectTimer); reconnectTimer = null; }
      if (pairingTimer) { clearTimeout(pairingTimer); pairingTimer = null; }
    });
  }

  // Cierre de la auth.db de la conexión en curso (lo fija start()).
  let cerrarAuthActual = null;

  function clearSession() {
    try { cerrarAuthActual?.(); } catch {}
    try {
      if (!fs.existsSync(sessionDir)) return;
      for (const f of fs.readdirSync(sessionDir)) {
        try { fs.unlinkSync(path.join(sessionDir, f)); } catch {}
      }
      log.warn("Sesión limpiada");
    } catch (e) { log.error("clearSession: " + (e.message || e)); }
  }

  // Cortes de conexión recientes, para poder explicar una seguidilla en
  // vez de dejarla en «reconectando...» para siempre.
  const marcasDeCorte = [];
  let pistaDeCortesDada = false;
  let conectadoDesde = 0;

  function backoffDelay() {
    const exp = Math.min(60000, 3000 * Math.pow(1.6, Math.min(retries, 8)));
    return Math.max(1000, exp + (Math.random() * 2000 - 1000));
  }

  async function start() {
    if (apagado || isRestarting) return;
    isRestarting = true;

    engine.transit(engine.LIFECYCLE.CONNECT);
    log.gray("Conectando con WhatsApp...");

    const {
      state,
      saveCreds: sc,
      close: cerrarBaseAuth,
      resetSignalKeys: authResetSignalKeys,
    } = await useSQLiteAuthState(sessionDir);
    // Una auth.db por conexión: se cierra al caer el socket (no se acumulan).
    let authCerrada = false;
    const cerrarAuth = () => {
      if (authCerrada) return;
      authCerrada = true;
      try { cerrarBaseAuth?.(); } catch {}
    };
    cerrarAuthActual = cerrarAuth;

    let ver;
    try { const v = await obtenerVersion(); ver = v.version; }
    // Fallback verificado en vivo (2026-09): 1044802095 conecta y da QR.
    catch { ver = [2, 3000, 1044802095]; }

    let saveTimer;
    const saveCreds = () => {
      clearTimeout(saveTimer);
      saveTimer = setTimeout(() => {
        Promise.resolve(sc()).catch((e) => log.warn("saveCreds: " + (e?.message || e)));
      }, 2000);
      if (typeof saveTimer.unref === "function") saveTimer.unref();
    };

    console.info = () => {};
    console.debug = () => {};

    // Caché de llaves Signal: además de ahorrar lecturas a SQLite, se puede
    // vaciar cuando una sesión se queda desincronizada (resetSignalKeys).
    const signalKeyCache = new NodeCache({ stdTTL: 300, checkperiod: 120, useClones: false });

    // Si el apagado llegó mientras se abría auth.db, no se fabrica socket:
    // el proceso se está yendo y un socket nuevo quedaría huérfano.
    if (apagado) {
      cerrarAuth();
      isRestarting = false;
      return null;
    }

    const s = crearSocket({
      version: ver,
      logger: pino({ level: "silent" }),
      browser: Browsers.macOS("Chrome"),
      printQRInTerminal: false,
      auth: {
        creds: state.creds,
        keys: makeCacheableSignalKeyStore(state.keys, pino({ level: "silent" }), signalKeyCache),
      },
      markOnlineOnConnect: false,
      syncFullHistory: false,
      shouldSyncHistoryMessage: () => false,
      fireInitQueries: false,
      generateHighQualityLinkPreview: false,
      shouldIgnoreJid: (j) => j.endsWith("@broadcast"),
      keepAliveIntervalMs: 30000,
      connectTimeoutMs: 20000,
      transactionOpts: { maxCommitRetries: 10, delayBetweenTriesMs: 3000 },
      emitOwnEvents: true,
      msgRetryCounterCache,
      cachedGroupMetadata: async (jid) => getCachedMeta(jid) ?? undefined,
      getMessage: async (key) => {
        if (!key?.id) return undefined;
        const a = key.remoteJid ? msgStore.get(key.remoteJid + ":" + key.id) : undefined;
        return a ? (a.message || a) : (msgStore.get(SK + key.id) || {}).message;
      },
    });

    sock = s;
    // El watchdog consulta engine.getSock(): sin esto siempre veía null y no
    // podía cerrar una conexión colgada ni medir la sesión sorda.
    try { engine.setSock?.(s); } catch { /* motor mínimo de pruebas */ }
    instalarGuardia(s); // idempotente: refuerza sendMessage/relayMessage
    patchGroupMetadata(s);
    // El conector guarda las parejas LID ↔ teléfono en el auth state: desde
    // aquí la capa LID puede preguntárselas (local, sin red) en vez de
    // esperar a que aparezcan en un mensaje.
    lid.conectarSesion(s);
    s.msgRetryCounterCache = msgRetryCounterCache;
    s._signalKeyCache = signalKeyCache;
    s.resetSignalKeys = (resetOpts = {}) => {
      const res = typeof authResetSignalKeys === "function"
        ? authResetSignalKeys(resetOpts)
        : { senderKeys: 0, sessions: 0, total: 0, alcance: resetOpts?.chatJid || "todos" };
      try { signalKeyCache.flushAll(); } catch {}
      return res;
    };
    s.ev.on("creds.update", saveCreds);
    s.ev.on("group-participants.update", ({ id }) => { deleteCachedMeta(id); });
    // La 7.x emite cada pareja que descubre (mensaje, app-state, usync).
    // Se guarda en nuestra tabla para que sobreviva incluso a un cambio de
    // conector, y para unificar la economía en el acto.
    s.ev.on("lid-mapping.update", ({ lid: lidJid, pn: pnJid } = {}) => {
      if (!lidJid || !pnJid) return;
      lid.aprender(lidJid, pnJid);
    });
    s.ev.on("groups.update", (updates) => { for (const u of (updates || [])) deleteCachedMeta(u.id); });
    s.sendText = (j, t, q, o) => s.sendMessage(j, { text: t, ...o }, { quoted: q });
    s.reply = (j, t, q, o) => {
      const content = typeof t === "string" ? { text: t } : (t || {});
      const quote = q?.key ? q : (q?.full || q);
      return s.sendMessage(j, { ...content, ...(o || {}) }, { quoted: quote });
    };

    // ═══ Punto único de envío (anti-ban) ═══════════════════════════
    // TODO lo que sale por esta conexión (comandos Ginko, msg.reply,
    // router, envíos internos) pasa por la cola serial del engine con
    // shinJitter + warm-up: se envía la función RAW de Baileys
    // (origSM) a la cola, NO este wrapper, para evitar recursión
    // (la cola processa una tarea a la vez; encolar desde dentro
    // deadlockearía). El router ya no encola explícitamente:
    // sock.sendMessage lo hace solo.
    // (También conserva el fix "Waiting for message" del msgStore.)
    const origSM = s.sendMessage.bind(s);
    const sendQueue = engine.getSendQueue();
    crudosPorSocket.set(s, { send: null, relay: null });

    /**
     * Socket sobre el que debe salir de verdad un envío. Si el que hizo la
     * llamada ya fue sustituido por una reconexión, se usa el vigente.
     */
    function socketDeEnvio(origen) {
      return sock && sock !== origen ? sock : origen;
    }

    /**
     * Ejecuta un envío y, si falla por una sesión Signal rota, renueva las
     * llaves y lo reintenta UNA vez. Los canales/difusión no tienen sesión
     * Signal que renegociar, así que ahí no se toca nada.
     */
    async function conRecuperacionSignal(destinoSock, jid, fn) {
      try {
        return await fn();
      } catch (err) {
        if (!esErrorDeSesionSignal(err) || !jid || jid.endsWith("@broadcast") || jid.endsWith("@newsletter")) {
          throw err;
        }
        try {
          if (jid.endsWith("@g.us")) {
            destinoSock.resetSignalKeys?.({ chatJid: jid });
          } else if (typeof destinoSock.assertSessions === "function") {
            await destinoSock.assertSessions([jid], true);
          }
          if (typeof destinoSock.uploadPreKeysToServerIfRequired === "function") {
            await destinoSock.uploadPreKeysToServerIfRequired();
          } else if (typeof destinoSock.uploadPreKeys === "function") {
            await destinoSock.uploadPreKeys(5);
          }
          log.gray(`Signal: sesión renovada para ${jid}, reintentando envío`);
          return await fn();
        } catch {
          throw err;
        }
      }
    }

    s.sendMessage = async (j, c, o) => {
      // Baileys hace `me.lid.split(...)` al enviar a un JID @lid. Si
      // la sesión es anterior al despliegue de LID y nunca guardó ese dato,
      // esa línea lanza TypeError y el envío se pierde (el usuario ve
      // "error interno" en cualquier comando). El teléfono es la misma
      // persona: se envía por ahí.
      if (esJidLid(j) && !s.user?.lid) {
        const pn = lid.pnDeLid(j);
        if (pn) {
          if (process.env.LOG_LEVEL === "debug") {
            log.gray(`[lid] la sesión no tiene me.lid: se envía a ${pn} en vez de ${j}`);
          }
          j = pn;
        }
      }
      // ── Guardián (ver #lib/wa-guard) ──────────────────────────────
      // Antes del estilizado: si el mensaje lleva un tipo que los
      // clientes viejos no pintan, se degrada a texto AQUÍ y no sale
      // nunca el aviso "Actualizar WhatsApp".
      {
        const r = normalizarContenido(c);
        if (r.degradado) log.warn("wa-guard: " + r.degradado + " degradado a texto (" + (r.content?.text || "").slice(0, 40) + ")");
        c = r.content;
      }
      // B2.2: reacciones, borrados y ediciones NO son mensajes nuevos para
      // WhatsApp (no generan notificación ni cuentan como "envío masivo"),
      // así que NO deben gastar la cuota diaria del warm-up. Siguen pasando
      // por la cola con su delay (el ritmo anti-ban se conserva intacto),
      // pero ya no agotan el tope diario ni se quedan bloqueadas detrás de
      // él. Antes, un solo .play gastaba 9 de los 20 envíos del día 0
      // porque cada reaccion/borrado contaba igual que un audio.
      // Pase de estilo: el sistema de diseño lo usaban 9 comandos de
      // 212, así que en vez de reescribir 101 ficheros a mano (y
      // romper alguno por el camino) el texto se peina aquí, de una
      // vez, justo antes de salir. La función es cobarde: si duda,
      // devuelve el texto igual. Se apaga con SHIN_ESTILO=0.
      if (c && typeof c.text === "string" && process.env.SHIN_ESTILO !== "0") {
        try { c = { ...c, text: estilizar(c.text) }; } catch {}
      }

      const esLigero = esEnvioLigero(c);
      const ritmo = engine.getRitmo && engine.getRitmo();
      const esCaliente = !!(ritmo && j && ritmo.caliente(j));
      const isPriority = esLigero || !!(o && o._priority) || sendQueue.inPriority();
      const qo = {
        messageLength: c?.text?.length || 0,
        // A quién va: el ritmo cuenta conversaciones nuevas por destinatario.
        destino: j,
        esRespuesta: esCaliente,
        isNewContact: Boolean(ritmo && j && !esCaliente),
        // B1.4: prioridad por flag explícito (_priority) o por ventana de
        // prioridad activa (comandos priority: .menu/.ping/.owner).
        isPriority,
        countsForQuota: !esLigero,
      };
      if (o) { delete o._priority; } // no fugarse a Baileys
      // El «escribiendo…» de antes de mandar. Es la señal más barata que hay
      // y la única que WhatsApp nombra en su propio documento sobre spam: una
      // cuenta que nunca enciende el tecleo es señal de abuso. Va dentro del
      // turno de la cola (no antes), para que el orden sea siempre el mismo.
      const r = await sendQueue.enqueue(async () => {
        // El socket que llamó puede haber muerto mientras esperaba en cola.
        const destinoSock = socketDeEnvio(s);
        const crudos = crudosPorSocket.get(destinoSock) || { send: origSM };
        const enviarCrudo = crudos.send || origSM;
        const tecleando = !esLigero && !isPriority && ritmo && ritmo.ajustes.presencia;
        if (tecleando) await teclear(destinoSock, j, qo.messageLength, ritmo);
        try {
          return await conRecuperacionSignal(destinoSock, j, () => enviarCrudo(j, c, o));
        } finally {
          if (tecleando) dejarDeTeclear(destinoSock, j);
        }
      }, qo);
      try {
        if (r?.key?.id) {
          const st = { key: r.key, message: mensajeLigeroParaStore(c, r) };
          msgStore.set(j + ":" + r.key.id, st);
          msgStore.set(SK + r.key.id, st);
          while (msgStore.size > SMAX) msgStore.delete(msgStore.keys().next().value);
        }
      } catch {}
      return r;
    };

    crudosPorSocket.set(s, { ...(crudosPorSocket.get(s) || {}), send: origSM });

    // relayMessage (tarjetas interactivas: menú con botones, templates)
    // TAMBIÉN por la cola; sin esto los interactivos se saltarían el
    // anti-ban. Seguro: el sendMessage interno de Baileys usa su propia
    // closure relayMessage, no esta propiedad, así no hay recursión.
    const origRelay = s.relayMessage.bind(s);
    crudosPorSocket.set(s, { ...(crudosPorSocket.get(s) || {}), relay: origRelay });
    s.relayMessage = async (j, m, o) => {
      // Misma guarda que en sendMessage: las tarjetas interactivas también
      // pueden ir a un chat @lid y tropezar con la misma línea de Baileys.
      if (esJidLid(j) && !s.user?.lid) {
        const pn = lid.pnDeLid(j);
        if (pn) j = pn;
      }
      // ── Guardián ──────────────────────────────────────────────────
      // Los interactivos, eventos y álbumes viajan por aquí. Se reparan
      // (messageVersion, cabecera, botones) o se degradan a texto.
      {
        const r = normalizarContenido(m);
        if (r.degradado) log.warn("wa-guard: " + r.degradado + " degradado a texto en relayMessage");
        m = asegurarContexto(r.content);
        if (o && o.additionalNodes) o = { ...o, additionalNodes: normalizarNodos(o.additionalNodes) };
      }
      const text = m?.conversation || m?.extendedTextMessage?.text || m?.imageMessage?.caption || "";
      const ritmo = engine.getRitmo && engine.getRitmo();
      const esCaliente = !!(ritmo && j && ritmo.caliente(j));
      const sentId = await sendQueue.enqueue(() => {
        const destinoSock = socketDeEnvio(s);
        const crudos = crudosPorSocket.get(destinoSock) || { relay: origRelay };
        const retransmitir = crudos.relay || origRelay;
        return conRecuperacionSignal(destinoSock, j, () => retransmitir(j, m, o));
      }, {
        messageLength: String(text).length,
        destino: j,
        esRespuesta: esCaliente,
        isNewContact: Boolean(ritmo && j && !esCaliente),
        isPriority: sendQueue.inPriority(), // B1.4: tarjetas interactivas de comandos priority
        // Las ediciones y borrados que viajan como protocolMessage no
        // crean mensaje nuevo: respetan el delay pero no gastan cuota.
        countsForQuota: !esRelayLigero(m),
      });
      // Guardar también tarjetas interactivas / álbumes en msgStore para que
      // getMessage() pueda reenviarlas si el teléfono pide retry receipt.
      try {
        const msgId = (typeof sentId === "string" && sentId) || o?.messageId;
        if (msgId && m) {
          const st = { key: { remoteJid: j, id: msgId, fromMe: true }, message: m };
          msgStore.set(j + ":" + msgId, st);
          msgStore.set(SK + msgId, st);
          while (msgStore.size > SMAX) msgStore.delete(msgStore.keys().next().value);
        }
      } catch {}
      return sentId;
    };

    s.decodeJid = (jid) => {
      if (!jid) return jid;
      if (/:\d+@/i.test(jid)) {
        const d = jidDecode(jid) || {};
        if (d.user && d.server) return d.user + "@" + d.server;
      }
      return jid;
    };

    // messages.upsert
    s.ev.on("messages.upsert", async ({ messages, type }) => {
      // Señal de vida para el watchdog (la conexión fluye de verdad)
      if (watchdog) watchdog.tick();
      if (engine.getState() < engine.LIFECYCLE.READY) return;
      if (!Array.isArray(messages)) return;

      // Señal de vida para el detector de sordera: si esto deja de llegar con
      // la conexión «abierta», la sesión está sorda (#2491).
      const ses = engine.getSesion?.();
      ses?.sordera?.latido?.();

      // Portón de reentrada: tras reconectar se descartan los mensajes viejos
      // y los repetidos. Contestar una ráfaga de conversaciones de hace media
      // hora es peor que no contestar.
      const entrantes = ses?.activo ? ses.porton.filtrar(messages) : messages;
      if (entrantes.length === 0) return;
      messages = entrantes;

      for (const msg of messages) {
        try {
          if (!msg?.message || msg.key?.remoteJid === "status@broadcast") continue;
          // Ignorar mensajes enviados por el código interno del bot (evita bucles)
          if (msg.key?.fromMe && msg.key?.id && msgStore.has(SK + msg.key.id)) continue;
          const rawTs = typeof msg.messageTimestamp === "object" && msg.messageTimestamp !== null
            ? (msg.messageTimestamp.low || Number(msg.messageTimestamp))
            : Number(msg.messageTimestamp || 0);

          // Descartar únicamente mensajes históricos viejos de hace más de 3 minutos
          if (rawTs > 0 && (Date.now() - rawTs * 1000) > 180_000) continue;

          // Desenvolver recursivamente wrappers de mensajes (ephemeral, viewOnce, etc.)
          let inner = msg.message;
          while (
            inner?.ephemeralMessage?.message ||
            inner?.viewOnceMessage?.message ||
            inner?.viewOnceMessageV2?.message ||
            inner?.viewOnceMessageV2Extension?.message ||
            inner?.documentWithCaptionMessage?.message ||
            inner?.editedMessage?.message
          ) {
            inner =
              inner.ephemeralMessage?.message ||
              inner.viewOnceMessage?.message ||
              inner.viewOnceMessageV2?.message ||
              inner.viewOnceMessageV2Extension?.message ||
              inner.documentWithCaptionMessage?.message ||
              inner.editedMessage?.message;
          }
          msg.message = inner;

          // La pareja LID ↔ teléfono se aprende ANTES de decidir si el
          // mensaje es un comando: un "hola", un sticker o un mensaje sin
          // texto también sirven para no partir la cuenta del usuario.
          const parejaMsg = lid.aprenderDeMensaje(msg.key);
          // Si el mensaje solo trajo un @lid y aún no sabemos su teléfono,
          // consultamos el mapa local de auth.db ANTES de serializar para que
          // el dueño/admin sea reconocido desde el primer mensaje sin carrera.
          if (parejaMsg.lid && !parejaMsg.pn && !lid.pnDeLid(parejaMsg.lid) && lid.conectorActivo()) {
            await lid.resolverConector(parejaMsg.lid).catch(() => {});
          } else {
            lid.refrescarDesdeConector(msg.key);
          }

          if (msg?.key?.id) {
            msgStore.set(msg.key.remoteJid + ":" + msg.key.id, msg.message);
            if (msgStore.size > SMAX) msgStore.delete(msgStore.keys().next().value);
          }
          // Calentar la conversación entrante: responder a quien ya escribió
          // no gasta el cupo de chats nuevos ni se frena en descanso/madrugada.
          if (!msg.key?.fromMe && msg.key?.remoteJid) {
            engine.getRitmo?.()?.anotarEntrante?.(msg.key.remoteJid);
          }
          if (onMessage) onMessage(s, msg).catch(e => log.error("onMessage: " + (e.message || e)));
        } catch (e) { log.error("msg.upsert: " + (e.message || e)); }
      }
    });

    // connection.update
    s.ev.on("connection.update", async (upd) => {
      const { qr, connection, lastDisconnect, isNewLogin } = upd;

      // Sin QR, a propósito: en un móvil no cabe y partido no se puede
      // escanear. Si el conector manda uno es porque nadie pidió el
      // código todavía; se ignora y se dice qué hacer, una sola vez.
      if (qr != null && !state.creds.registered && !pairingNumber && !avisoSinNumero) {
        avisoSinNumero = true;
        log.warn("WhatsApp pide vincular, pero no sé con qué número: reinicia con --code o define PAIRING_NUMBER.");
      }

      if (connection === "open") {
        retries = 0;
        isRestarting = false;
        patientWarned = false;
        // Al volver, el ritmo arranca suave y el portón de reentrada se cierra
        // unos segundos: el pico de envíos y la reentrega de mensajes viejos
        // son los dos sustos clásicos de una reconexión.
        engine.getSesion?.()?.calma?.reiniciar?.();
        engine.getSesion?.()?.porton?.reiniciar?.();
        engine.getSesion?.()?.sordera?.reiniciar?.();
        if (typeof engine.resetBootTime === "function") engine.resetBootTime();
        if (Date.now() - lastRestartAt > 60000) restartStreak = 0;

        // FORZAR guardado inmediato de credenciales ANTES de que se cierre
        clearTimeout(saveTimer);
        try { await sc(); } catch (e) { log.warn("saveCreds al conectar: " + (e?.message || e)); }
        saveTimer = null;

        conectadoDesde = Date.now();
        if (podarCortes(marcasDeCorte).length === 0) pistaDeCortesDada = false;

        // Volvió la conexión: lo que se quedó en cola sale ahora, en orden.
        // El motivo es "conexion" y no un resume() a secas para no quitarle
        // la pausa al watchdog si la tiene puesta por riesgo.
        try { engine.getSendQueue()?.resume?.("conexion"); } catch {}

        engine.transit(engine.LIFECYCLE.READY);
        if (s.user?.lid && s.user?.id) {
          lid.aprender(s.user.lid, s.user.id);
        }
        engine.emit("connected", s.user);
        log.success("[ ✿ ] Conectado a: " + (s.user?.name || s.user?.id || "?"));
        if (onReady) onReady(s);

        // Resolver metadata del canal oficial en background
        resolveChannel(s, db).catch(() => {});

        // Pre-aprender el @lid del dueño al conectar: WhatsApp solo permite
        // consultar teléfono → LID (no LID → teléfono). Así aunque el dueño
        // escriba desde un chat privado @lid sin senderPn/remoteJidAlt, el
        // bot ya conoce su pareja LID ↔ teléfono desde el arranque.
        const ownerLidTimer = setTimeout(async () => {
          try {
            const candidatos = new Set([
              engine.getOwnerJid?.(),
              process.env.OWNER_NUMBER,
              ...(Array.isArray(globalThis.owner) ? globalThis.owner : []),
            ].filter(Boolean));
            for (const raw of candidatos) {
              const limpio = String(raw).replace(/\D/g, "");
              if (limpio.length < 8) continue;
              const pnJid = limpio + "@s.whatsapp.net";
              if (lid.lidDePn(pnJid)) continue;
              const lidJid = await lid.resolverConector(pnJid, { red: true });
              if (!lidJid && typeof s.onWhatsApp === "function") {
                const info = await s.onWhatsApp(pnJid).catch(() => null);
                const item = Array.isArray(info) ? info[0] : null;
                if (item?.lid) lid.aprender(item.lid, item.jid || pnJid);
              }
            }
          } catch {}
        }, 800);
        if (typeof ownerLidTimer.unref === "function") ownerLidTimer.unref();

        // B2.2: contador de grupos al conectar para /health.
        const groupsTimer = setTimeout(async () => {
          try {
            const groups = await s.groupFetchAllParticipating();
            const n = Object.keys(groups || {}).length;
            if (typeof engine.setGroupCount === "function") engine.setGroupCount(n);
            log.info("Grupos: " + n);
          } catch {}
        }, 1500);
        if (typeof groupsTimer.unref === "function") groupsTimer.unref();
        if (engine.getState() < engine.LIFECYCLE.RUNNING) engine.transit(engine.LIFECYCLE.RUNNING);
        if (watchdog) watchdog.tick();
      }

      if (isNewLogin) {
        log.info("Nuevo dispositivo vinculado");
        // Forzar saveCreds inmediato cuando se vincula
        clearTimeout(saveTimer);
        try { await sc(); } catch (e) { log.warn("saveCreds al vincular: " + (e?.message || e)); }
        saveTimer = null;
      }

      if (connection === "close") {
        // La conexión se cayó: la cola se para SIN vaciarse. Todo lo que
        // llegue mientras estamos fuera (una respuesta a un comando, un
        // aviso) espera aquí y sale al reconectar. Antes no se pausaba:
        // esos envíos morían contra el socket cerrado y se perdían.
        try { engine.getSendQueue()?.pause?.("conexion"); } catch {}

        remove(s);

        // Última escritura de credenciales y cierre diferido de la auth.db
        // (da margen a escrituras en vuelo del socket que acaba de caer).
        clearTimeout(saveTimer);
        try { await sc(); } catch (e) { log.warn("saveCreds al cerrar: " + (e?.message || e)); }
        saveTimer = null;
        const cierre = setTimeout(cerrarAuth, 3000);
        if (typeof cierre.unref === "function") cierre.unref();

        const code = lastDisconnect?.error?.output?.statusCode || 0;
        const registered = !!state.creds.registered;

        // B1.2: el riesgo solo cuenta con sesión YA válida. Durante el
        // pairing las desconexiones son normales (bloqueo de pantalla en
        // Android, datos móviles) y NO son señal de ban.
        if (registered) health.recordDisconnect();

        // DEBUG: mostrar codigo exacto
        const reasonName = Object.keys(DisconnectReason).find(k => DisconnectReason[k] === code) || "unknown";
        log.gray("▸ Desconexion codigo: " + code + " (" + reasonName + ")");

        // Cuánto duró la conexión y por qué se corta tanto. Un 428 no dice
        // quién cerró: si van tres en diez minutos, casi siempre es Android
        // durmiendo la app o una segunda instancia con la misma sesión.
        if (conectadoDesde) {
          const seg = Math.round((Date.now() - conectadoDesde) / 1000);
          log.gray("▸ Duró " + (seg >= 60 ? Math.round(seg / 60) + " min" : seg + " s") + " conectada");
          conectadoDesde = 0;
        }
        marcasDeCorte.push(Date.now());
        const corte = analizarCortes(podarCortes(marcasDeCorte));
        if (corte.pista && !pistaDeCortesDada) {
          pistaDeCortesDada = true;
          log.warn(corte.pista);
        }

        if ([DisconnectReason.loggedOut, DisconnectReason.forbidden,
             DisconnectReason.multideviceMismatch].includes(code)) {
          log.warn("Desvinculado (" + code + ") — limpiando sesión");
          health.recordError(new Error("logged_out"));
          clearSession();
          // Avisar al panel de que esto NO es una caída cualquiera: la
          // sesión ya no sirve y hay que volver a vincular. Sin este aviso,
          // el supervisor relanzaba el bot con el mismo número, este volvía
          // a salir con 401 y el bucle no se rompía nunca.
          try { if (process.send) process.send("sesion-perdida"); } catch {}
          process.exit(1);
        }

        if (code === DisconnectReason.connectionReplaced) {
          log.warn("Conexión reemplazada.");
          isRestarting = false;
          return;
        }

        // ── Sesión inválida: limpiar automáticamente ──
        if (code === DisconnectReason.badSession) {
          log.warn("Sesión inválida — limpiando y reconectando...");
          clearSession();
          isRestarting = false;
          scheduleReconnect(3000);
          return;
        }

        // ── RestartRequired (515): normal después del pairing ──
        // Backoff escalonado si se encadena.
        if (code === DisconnectReason.restartRequired || code === 0) {
          const now = Date.now();
          restartStreak = (now - lastRestartAt < 60000) ? restartStreak + 1 : 1;
          lastRestartAt = now;
          if (restartStreak >= 6) {
            if (registered) {
              log.fatal("Demasiados restarts seguidos (c0) — saliendo SIN borrar la sesión");
              log.warn("Si el fallo persiste al reiniciar, borra la carpeta Sessions/Owner para vincular de nuevo.");
              process.exit(1);
            }
            log.fatal("Demasiados restarts seguidos (c0) — limpiando sesión");
            clearSession();
            process.exit(1);
          }
          const rDelays = [1000, 1000, 15000, 60000, 300000];
          const rDelay = rDelays[Math.min(restartStreak - 1, rDelays.length - 1)];
          log.gray(`Reconectando con credenciales nuevas (streak ${restartStreak}) en ${Math.round(rDelay / 1000)}s...`);
          isRestarting = false;
          scheduleReconnect(rDelay);
          return;
        }

        if (!registered) {
          // B1.2: pairing paciente — aquí los reintentos NO cuentan.
          const pd = backoffDelay();
          log.gray(`Pairing: desconexión (${code}), reintentando en ${Math.round(pd / 1000)}s...`);
          isRestarting = false;
          scheduleReconnect(pd);
          return;
        }

        retries++;
        if (retries > MAX_RETRIES) {
          if (!patientWarned) {
            log.warn("Muchos reintentos seguidos — modo paciente: reintento cada ~5 min, sesión intacta");
            patientWarned = true;
          }
          const pd = 300000 + Math.floor(Math.random() * 30000);
          isRestarting = false;
          scheduleReconnect(pd);
          return;
        }

        const reasonMessages = {
          [DisconnectReason.connectionLost]: "Se perdió la conexión al servidor, reconectando...",
          [DisconnectReason.connectionClosed]: "Conexión cerrada, reconectando...",
          [DisconnectReason.restartRequired]: "Es necesario reiniciar...",
          [DisconnectReason.timedOut]: "Tiempo agotado, reconectando...",
        };
        const d = backoffDelay();
        log.warn(reasonMessages[code] || `Desconexión (${code}), reconectando en ${Math.round(d / 1000)}s...`);
        isRestarting = false;
        scheduleReconnect(d);
      }
    });

    // Pairing code flow
    if (pairingMethod === "code" && pairingNumber && !state.creds.registered) {
      pairingTimer = setTimeout(async () => {
        pairingTimer = null;
        try {
          if (!state.creds.registered) {
            const phone = pairingNumber.replace(/\D/g, "");
            // Marca de diagnóstico: deja constancia en la consola de que el
            // bot SÍ llegó a pedir el código. La usa scripts/verificar-pairing.js,
            // que comprueba el arranque real con un número inventado.
            if (process.env.SHIN_PAIRING_DEBUG === "1") log.info("Pairing: solicitando código de vinculación…");
            const pair = await s.requestPairingCode(phone);
            const code = formatearCodigoDeVinculacion(pair);
            // El código va en una línea con MARCA, no dibujado en el
            // registro. El registro se desplaza y el código acababa fuera
            // de pantalla justo cuando había que teclearlo. El panel lo
            // intercepta y lo deja fijo en su propia fila.
            //
            //   SHIN_PAIRING::<numero>::<codigo>
            //
            // Sin panel (node index.js a secas) nadie intercepta la marca y
            // se ve la tarjeta dibujada como siempre.
            if (process.env.SHIN_VIGILADO === "1") {
              console.log("SHIN_PAIRING::" + phone + "::" + code);
            } else {
              console.log(panelCodigo({ numero: phone, codigo: code }));
            }
          }
        } catch (e) { log.error("Pairing: " + (e.message || e)); }
      }, pairingDelayMs);
      if (typeof pairingTimer.unref === "function") pairingTimer.unref();
    }

    isRestarting = false;
    return s;
  }

  return { start, getSocket: () => sock };
}