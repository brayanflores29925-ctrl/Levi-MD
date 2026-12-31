/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
import log from "#logger";
import makeWASocket, { Browsers, makeCacheableSignalKeyStore, fetchLatestBaileysVersion, DisconnectReason, jidDecode } from 'baileys';
import { useSQLiteAuthState } from '#lib/sqliteAuth';
import NodeCache from 'node-cache';
import events from '#events';
import qrcode from 'qrcode';
import pino from 'pino';
import fs from 'fs';
import path from 'path';
import chalk from 'chalk';
import { patchGroupMetadata, getCachedMeta } from '#serialize';
import { sendNativeQuickReply } from '#lib/native-reply';
import { tiempoLargo as msToTime } from "#lib/tiempo";
import db from '../../src/services/ginko-db.js';
import { atenderMensajeSubbot } from '../../src/lib/entrada-subbot.js';
import { resolverTelefonoPairing, telefonoEscrito } from '../../src/lib/pairing-telefono.js';
import { activosDeConns, leerControl, conexionesDe, sesionSubbotRegistrada } from '../../src/lib/control-subbots.js';

if (!global.conns) global.conns = new Map();
const reintentos = {};
const commandFlags = {};
const restauracionesEnCurso = new Set();
let restauracionActual = null;
const pairingRequests = new Set();
const reconnectTimers = new Map();

function cancelarReconexion(id) {
  const key = String(id || '');
  const timer = reconnectTimers.get(key);
  if (timer) clearTimeout(timer);
  reconnectTimers.delete(key);
}

function programarReconexion(id, callback, delay, reservaId = id) {
  const key = String(id || '');
  cancelarReconexion(key);
  const timer = setTimeout(async () => {
    reconnectTimers.delete(key);
    try { await callback(); }
    catch (e) { restauracionesEnCurso.delete(reservaId); log.error('[SUBBOT RECONNECT]', e); }
  }, delay);
  reconnectTimers.set(key, timer);
}

function quitarConexion(sock, id) {
  const key = cleanJid(String(id || ''));
  if (global.conns instanceof Map) {
    for (const [k, value] of global.conns.entries()) {
      if (value === sock || cleanJid(String(k)) === key) global.conns.delete(k);
    }
  } else if (Array.isArray(global.conns)) {
    global.conns = global.conns.filter((value) => value !== sock);
  } else if (global.conns && typeof global.conns === 'object') {
    for (const [k, value] of Object.entries(global.conns)) {
      if (value === sock) delete global.conns[k];
    }
  }
}
const cleanJid = (jid = '') => jid.replace(/:\d+/, '').split('@')[0];
const sessionsPath = path.resolve(process.cwd(), 'Sessions');
const subsPath = path.join(sessionsPath, 'Subs');

function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function getClient(client) {
  const userId = client?.user?.id?.split(':')[0];
  if (!userId) return client;
  const conns = global.conns;
  if (conns instanceof Map) {
    for (const c of conns.values()) if (c?.user?.id?.split(':')[0] === userId) return c;
    return client;
  }
  if (Array.isArray(conns)) return conns.find((c) => c?.user?.id?.split(':')[0] === userId) || client;
  if (conns && typeof conns === 'object') {
    const found = Object.values(conns).find((c) => c?.user?.id?.split(':')[0] === userId);
    return found || client;
  }
  return client;
}

export function remove(sock) {
  if (!sock) return;
  try { sock.ev.removeAllListeners(); } catch {}
  try { sock.ws?.close(); } catch {}
  try { sock.end?.(new Error('replaced')); } catch {}
  try { sock.msgRetryCounterCache?.close(); } catch {}
}

const logger = pino({ level: 'silent' });
const versionCache = { value: null, expiresAt: 0, pending: null };
async function getVersion() {
  if (versionCache.value && Date.now() < versionCache.expiresAt) return versionCache.value;
  // Varios sub-bots pueden arrancar juntos: comparten una sola consulta.
  if (!versionCache.pending) {
    versionCache.pending = fetchLatestBaileysVersion()
      .then((latest) => {
        versionCache.value = latest.version;
        versionCache.expiresAt = Date.now() + 60 * 60 * 1000;
        return versionCache.value;
      })
      .catch(() => versionCache.value || [2, 3000, 1033105955])
      .finally(() => { versionCache.pending = null; });
  }
  return versionCache.pending;
}

function backoffDelay(attempt, baseMs = 4000, maxMs = 45000, jitterMs = 2000) {
  const exponential = baseMs * Math.pow(1.6, Math.min(attempt, 8));
  const capped = Math.min(maxMs, exponential);
  return Math.max(2000, capped + (Math.random() * jitterMs * 2 - jitterMs));
}

function getBannerBuffer() {
  const possiblePaths = [
    path.resolve(process.cwd(), 'assets', 'brand', 'banner-day.png'),
    path.resolve(process.cwd(), 'assets', 'brand', 'banner-night.png'),
  ];
  for (const p of possiblePaths) {
    if (fs.existsSync(p)) {
      try { return fs.readFileSync(p); } catch {}
    }
  }
  return null;
}

export async function startSubBot(msg, client, caption = '', isCode = false, phone = '', chatId = '', isCommand = false, restaurando = false) {
  const id = restaurando ? String(phone) : telefonoEscrito(phone);
  if (!/^\d+$/.test(id)) throw new Error('No se pudo obtener el número del Sub-Bot.');
  ensureDir(subsPath);
  const sessionFolder = path.join(subsPath, id);
  const senderId = msg?.sender;
  cancelarReconexion(id);
  const { state, saveCreds: saveCredsDB, close: closeAuthDB } = await useSQLiteAuthState(sessionFolder);
  const version = await getVersion();
  let saveCredsTimer = null;
  const saveCreds = () => { clearTimeout(saveCredsTimer); saveCredsTimer = setTimeout(saveCredsDB, 2000); };
  const msgRetryCounterCache = new NodeCache({ stdTTL: 3600, checkperiod: 600, useClones: false });
  const msgStore = new Map();
  const msgLimit = 500;
  const socks = makeWASocket({
    version,
    logger,
    printQRInTerminal: false,
    browser: Browsers.windows('Chrome'),
    auth: { creds: state.creds, keys: makeCacheableSignalKeyStore(state.keys, logger) },
    markOnlineOnConnect: false,
    syncFullHistory: false,
    shouldSyncHistoryMessage: () => false,
    fireInitQueries: false,
    generateHighQualityLinkPreview: false,
    shouldIgnoreJid: (jid) => jid.endsWith('@broadcast'),
    keepAliveIntervalMs: 30000,
    connectTimeoutMs: 20000,
    transactionOpts: { maxCommitRetries: 10, delayBetweenTriesMs: 3000 },
    emitOwnEvents: false,
    msgRetryCounterCache,
    cachedGroupMetadata: async (jid) => getCachedMeta(jid) ?? undefined,
    getMessage: async (key) => msgStore.get(key.remoteJid + ':' + key.id),
  });
  patchGroupMetadata(socks);
  // Solo ignorar mensajes emitidos por este socket, no los enviados por su dueño.
  const enviados = new Set();
  const sendOriginal = socks.sendMessage.bind(socks);
  socks.sendMessage = async (...args) => {
    const result = await sendOriginal(...args);
    if (result?.key?.id) {
      enviados.add(result.key.id);
      if (enviados.size > 500) enviados.delete(enviados.values().next().value);
    }
    return result;
  };
  // Código de vinculación con progreso en el mismo chat.
  if (isCode && phone && chatId && senderId) {
    pairingRequests.delete(senderId);

    (async () => {
      if (!commandFlags[senderId] || pairingRequests.has(senderId)) return;
      pairingRequests.add(senderId);
      let progressKey = null;

      const actualizarProgreso = async (text) => {
        if (!progressKey) return;
        await socks.client.sendMessage(chatId, {
          text,
          edit: progressKey
        }).catch(() => {});
      };

      try {
        const progressMsg = await socks.client.sendMessage(chatId, {
          text: '⏳ *VINCULACIÓN DE SUB-BOT*\n\n▰▱▱▱▱▱▱▱▱\n> Preparando conexión...'
        }, { quoted: msg });

        progressKey = progressMsg?.key;

        await actualizarProgreso(
          '⏳ *VINCULACIÓN DE SUB-BOT*\n\n▰▰▱▱▱▱▱▱▱\n> Conectando con WhatsApp...'
        );

        await socks.waitForSocketOpen();

        if (!commandFlags[senderId]) {
          pairingRequests.delete(senderId);
          return;
        }

        await actualizarProgreso(
          '⏳ *VINCULACIÓN DE SUB-BOT*\n\n▰▰▰▰▱▱▱▱▱\n> Solicitando código de vinculación...'
        );

        let codeGen = await socks.requestPairingCode(id);
        codeGen = codeGen.match(/.{1,4}/g)?.join('-') || codeGen;
        pairingRequests.delete(senderId);

        if (!commandFlags[senderId]) return;
        delete commandFlags[senderId];

        const instagramLink = global.links?.instagram || 'https://www.instagram.com/__ikg.05';
        const instagramTag = instagramLink.replace(/^https?:\/\/(www\.)?instagram\.com\//i, '@').replace(/\/$/, '');

        const textMessage =
          `\`✤\` Vincula tu *cuenta* usando el *código.*\n\n` +
          `> ✥ Sigue las *instrucciones*\n\n` +
          `*›* Click en los *3 puntos* (o Ajustes)\n` +
          `*›* Toque *Dispositivos vinculados*\n` +
          `*›* Vincular *nuevo dispositivo*\n` +
          `*›* Selecciona *Vincular con el número de teléfono*\n\n` +
          `*Código:* \`${codeGen}\`\n\n` +
          `ꕤ *\`Importante\`*\n` +
          `> ₊·( 🜸 ) ➭ Este *Código* expira en 60s y solo funciona en el *número que lo solicitó.*`;

        const bannerBuf = getBannerBuffer();

        const replyRes = await sendNativeQuickReply({
          sock: socks.client,
          jid: chatId,
          body: textMessage,
          footer: `❦ Shin-MD · Instagram: ${instagramTag}`,
          title: '❦ Shin-MD Sub-Bot',
          quoted: msg,
          buttons: [{ name: 'cta_copy', text: '📋 Copiar Código', copy_code: codeGen }],
          imageBuffer: bannerBuf,
        });

        let sentMsgKey = replyRes?.key;

        if (!replyRes?.sent) {
          const fallback = await socks.client.sendMessage(
            chatId,
            bannerBuf ? { image: bannerBuf, caption: textMessage } : { text: textMessage },
            { quoted: msg }
          ).catch(() => null);
          sentMsgKey = fallback?.key;
        }

        if (progressKey) {
          await socks.client.sendMessage(chatId, { delete: progressKey }).catch(() => {});
        }

        setTimeout(async () => {
          if (sentMsgKey) {
            await socks.client.sendMessage(chatId, { delete: sentMsgKey }).catch(() => {});
          }
        }, 30000);

      } catch (e) {
        pairingRequests.delete(senderId);
        const errorText = '❌ *ERROR AL SOLICITAR EL CÓDIGO*\n\n' +
          String(e?.message || e).slice(0, 300);

        if (progressKey) {
          await actualizarProgreso(errorText);
        } else {
          await socks.client.sendMessage(chatId, { text: errorText }).catch(() => {});
        }
        delete commandFlags[senderId];
      }
    })();
  }


  if (isCode && phone && chatId && senderId) {
    pairingRequests.delete(senderId);
    (async () => {
      if (!commandFlags[senderId] || pairingRequests.has(senderId)) return;
      pairingRequests.add(senderId);
      try {
        await socks.waitForSocketOpen();

        if (!commandFlags[senderId]) {
          pairingRequests.delete(senderId);
          return;
        }

        let codeGen = await socks.requestPairingCode(id); // id ya normalizado, sin + ni espacios
        codeGen = codeGen.match(/.{1,4}/g)?.join('-') || codeGen;
        pairingRequests.delete(senderId);

        if (!commandFlags[senderId]) return;
        delete commandFlags[senderId];

        const instagramLink = global.links?.instagram || 'https://www.instagram.com/__ikg.05';
        const instagramTag = instagramLink.replace(/^https?:\/\/(www\.)?instagram\.com\//i, '@').replace(/\/$/, '');
        const textMessage = `\`✤\` Vincula tu *cuenta* usando el *código.*\n\n` +
          `> ✥ Sigue las *instrucciones*\n\n` +
          `*›* Click en los *3 puntos* (o Ajustes)\n` +
          `*›* Toque *Dispositivos vinculados*\n` +
          `*›* Vincular *nuevo dispositivo*\n` +
          `*›* Selecciona *Vincular con el número de teléfono*\n\n` +
          `*Código:* \`${codeGen}\`\n\n` +
          `ꕤ *\`Importante\`*\n` +
          `> ₊·( 🜸 ) ➭ Este *Código* expira en 60s y solo funciona en el *número que lo solicitó.*`;

        const bannerBuf = getBannerBuffer();
        const replyRes = await sendNativeQuickReply({
          sock: socks.client,
          jid: chatId,
          body: textMessage,
          footer: `❦ Shin-MD · Instagram: ${instagramTag}`,
          title: '❦ Shin-MD Sub-Bot',
          quoted: msg,
          buttons: [{ name: 'cta_copy', text: '📋 Copiar Código', copy_code: codeGen }],
          imageBuffer: bannerBuf,
        });

        let sentMsgKey = replyRes?.key;
        if (!replyRes?.sent) {
          const fallback = await socks.client.sendMessage(
            chatId,
            bannerBuf ? { image: bannerBuf, caption: textMessage } : { text: textMessage },
            { quoted: msg }
          ).catch(() => null);
          sentMsgKey = fallback?.key;
        }

        setTimeout(async () => {
          if (sentMsgKey) {
            try { await socks.client.sendMessage(chatId, { delete: sentMsgKey }); } catch {}
          }
        }, 30000);
      } catch (e) {
        pairingRequests.delete(senderId);
        if (commandFlags[senderId]) {
          try {
            await socks.client.sendMessage(chatId, {
              text: '❌ Error al solicitar el código: ' + String(e?.message || e).slice(0, 300) +
                '\nNúmero: ' + String(phone)
            });
          } catch {}
          delete commandFlags[senderId];
        }
      }
    })();
  }
  socks.msgRetryCounterCache = msgRetryCounterCache;
  socks.isCommand = isCommand;
  socks.senderId = senderId;
  socks.chatId = chatId;
  socks.client = client;
  socks.isCode = isCode;
  socks.sessionFolder = sessionFolder;
  socks.closeAuthDB = closeAuthDB;
  socks.ev.on('creds.update', saveCreds);
  socks.decodeJid = (jid) => {
    if (!jid) return jid;
    if (/:\d+@/gi.test(jid)) {
      const decode = jidDecode(jid) || {};
      return (decode.user && decode.server && decode.user + '@' + decode.server) || jid;
    }
    return jid;
  };
  let bootTime = Date.now();
  let botReady = false;
  let closeHandled = false;
  socks.ev.on('messages.upsert', async ({ messages, type }) => {
    if (!botReady) return;
    if (type !== 'notify') return;
    for (const raw of messages) {
      if (raw?.message && raw?.key?.id) {
        const sid = raw.key.remoteJid + ':' + raw.key.id;
        msgStore.set(sid, raw.message);
        if (msgStore.size > msgLimit) msgStore.delete(msgStore.keys().next().value);
      }
      try {
        await atenderMensajeSubbot(raw, { sock: socks, router: globalThis.__shinRouter, enviados, bootTime });
      } catch (e) { log.ui(e); }
    }
  });
  try { await events(socks, msg); } catch (err) { log.ui(chalk.gray(`[ EVENT ERROR  ]  → ${err}`)); }
  socks.ev.on('connection.update', async ({ connection, lastDisconnect, qr }) => {
    if (connection === 'open') {
      restauracionesEnCurso.delete(id);
      closeHandled = false;
      cancelarReconexion(id);
      cancelarReconexion(socks.userId);
      bootTime = Date.now();
      botReady = true;
      socks.uptime = Date.now();
      socks.userId = cleanJid(socks.user?.id?.split('@')[0]);
      const botDir = socks.userId + '@s.whatsapp.net';
      const settings = db.getSettings(botDir);
      settings.type = 'Sub';
      db.setSettings(botDir, 'type', settings.type);
      if (global.conns instanceof Map) { global.conns.set(socks.userId, socks); }
      else if (Array.isArray(global.conns)) {
        const conss = global.conns.findIndex((c) => c.userId === socks.userId);
        if (conss !== -1) { global.conns[conss] = socks; } else { global.conns.push(socks); }
      }
      delete reintentos[socks.userId || id];
      log.ui(chalk.gray(`[ ✿  ]  SUB-BOT conectado: ${socks.userId}`));

      // Guardar credenciales de forma inmediata y síncrona
      clearTimeout(saveCredsTimer);
      // Si esto falla, la sesión del sub-bot no queda guardada y se cae al
      // reiniciar. Antes fallaba en silencio: ahora deja rastro en el log.
      try { await saveCredsDB(); }
      catch (e) { log.warn("Sub-bot " + (socks.userId || id) + ": no se pudieron guardar las credenciales (" + (e.message || e) + ")"); }

      const sentFlagFile = path.join(socks.sessionFolder, 'msg_sent.flag');
      const hasSentMessage = fs.existsSync(sentFlagFile);
      if (msg && socks.isCommand && !hasSentMessage && socks.client && socks.chatId) {
        await socks.client.sendMessage(chatId, { text: `✎ Has conectado un nuevo Socket de tipo *Sub*.` }, { quoted: msg });
        fs.writeFileSync(sentFlagFile, '1');
        socks.isCommand = false;
        if (!socks.isCode && commandFlags[socks.senderId]) delete commandFlags[socks.senderId];
      }
    }
    if (connection === 'close' && !closeHandled) {
      restauracionesEnCurso.add(id);
      closeHandled = true;
      const botId = socks.userId || id;
      const reason = lastDisconnect?.error?.output?.statusCode || lastDisconnect?.reason || 0;

      quitarConexion(socks, botId);
      clearTimeout(saveCredsTimer);

      try { await saveCredsDB(); }
      catch (e) { log.warn('[SUBBOT SAVE]', e?.message || e); }

      try { remove(socks); } catch {}
      try { closeAuthDB?.(); } catch (e) { log.warn('[SUBBOT DB CLOSE]', e?.message || e); }

      const isRegistered = Boolean(state.creds?.registered);
      const intentos = reintentos[botId] || 0;
      const delay = backoffDelay(intentos, 4000, 30000, 1500);
      const loggedOut = reason === DisconnectReason.loggedOut;

      if (isRegistered) {
        if (loggedOut || reason === 403) {
          restauracionesEnCurso.delete(id);
          cancelarReconexion(botId);
          log.warn(`[ ✿ ] SUB-BOT ${botId}: sesión rechazada (${reason}); se conserva y no se reintenta.`);
          delete reintentos[botId];
          return;
        }

        reintentos[botId] = intentos + 1;
        log.ui(chalk.gray(`[ ✿ ] SUB-BOT ${botId}: desconexión temporal (${reason}). Reconectando en ${Math.round(delay / 1000)}s.`));
        programarReconexion(botId, () =>
          startSubBot(msg, getClient(client), caption, isCode, phone, chatId, isCommand, restaurando), delay, id);
        return;
      }

      if ([401, 403].includes(reason)) {
        if (intentos < 5) {
          reintentos[botId] = intentos + 1;
          log.ui(chalk.gray(`[ ✿ ] SUB-BOT ${botId}: pairing pendiente. Reintento ${intentos + 1}/5.`));
          programarReconexion(botId, () =>
            startSubBot(msg, getClient(client), caption, isCode, phone, chatId, isCommand, restaurando), delay, id);
        } else {
          restauracionesEnCurso.delete(id);
          cancelarReconexion(botId);
          log.ui(chalk.gray(`[ ✿ ] SUB-BOT ${botId}: pairing expirado. La sesión se conserva.`));
          delete reintentos[botId];
        }
        return;
      }

      reintentos[botId] = intentos + 1;
      log.ui(chalk.gray(`[ ✿ ] SUB-BOT ${botId}: desconectado (${reason}). Reconectando en ${Math.round(delay / 1000)}s.`));
      programarReconexion(botId, () =>
        startSubBot(msg, getClient(client), caption, isCode, phone, chatId, isCommand, restaurando), delay, id);
    }

    // ── Envío de Código QR (TODO EN UN SOLO MENSAJE CON QR GENERADO) ──
    if (qr && !isCode && socks.client && chatId && senderId && commandFlags[senderId]) {
      try {
        delete commandFlags[senderId];
        const qrBuffer = await qrcode.toBuffer(qr, { scale: 8 });
        const instagramLink = global.links?.instagram || 'https://www.instagram.com/__ikg.05';
        const instagramTag = instagramLink.replace(/^https?:\/\/(www\.)?instagram\.com\//i, '@').replace(/\/$/, '');

        const qrText = `\`✤\` Vincula tu *cuenta* usando *código QR.*\n\n` +
          `> ✥ Sigue las *instrucciones*\n\n` +
          `*›* Click en los *3 puntos* (o Ajustes)\n` +
          `*›* Toque *Dispositivos vinculados*\n` +
          `*›* Vincular *nuevo dispositivo*\n` +
          `*›* Escanea el código *QR.*\n\n` +
          `> ₊·( 🜸 ) ➭ Recuerda no usar tu cuenta principal para registrar un socket.\n\n` +
          `❦ Shin-MD · Instagram: ${instagramTag}`;

        const msgQR = await socks.client.sendMessage(chatId, {
          image: qrBuffer,
          caption: qrText,
        }, { quoted: msg });

        setTimeout(async () => {
          if (msgQR?.key) {
            try { await socks.client.sendMessage(chatId, { delete: msgQR.key }); } catch {}
          }
        }, 30000);
      } catch (err) { log.error('[QR Error]', err); }
    }
  });
  return socks;
}


// Solo se recuperan sesiones ya vinculadas; no se toca ninguna credencial.
export function restaurarSubbots(client, opciones = {}) {
  if (restauracionActual) return restauracionActual;
  const { raiz = subsPath, iniciar = startSubBot, pendientes = restauracionesEnCurso, control = leerControl(), conexiones = global.conns } = opciones;
  restauracionActual = (async () => {
    if (!control.enabled || !fs.existsSync(raiz)) return 0;
    const carpetas = fs.readdirSync(raiz, { withFileTypes: true })
      .filter((d) => d.isDirectory() && /^\d+$/.test(d.name));
    const ocupados = new Set(conexionesDe(conexiones)
      .map((c) => cleanJid(String(c?.user?.id || c?.userId || ''))).filter(Boolean));
    for (const id of pendientes) ocupados.add(id);
    let iniciados = 0;
    for (const carpeta of carpetas) {
      if (ocupados.size >= control.limit) break;
      const id = carpeta.name;
      if (!id || ocupados.has(id) || !sesionSubbotRegistrada(path.join(raiz, carpeta.name))) continue;
      ocupados.add(id);
      pendientes.add(id);
      try {
        await iniciar(null, client, '', false, carpeta.name, '', false, true);
        iniciados++;
      } catch (e) {
        pendientes.delete(id);
        ocupados.delete(id);
        log.warn(`Sub-bot ${id}: no se pudo restaurar (${e.message || e}).`);
      }
    }
    return iniciados;
  })().finally(() => { restauracionActual = null; });
  return restauracionActual;
}


export default {
  command: ['code', 'qr', 'serbot', 'jadibot'],
  category: 'socket',
  description: 'Gestionar y vincular subbots por código o QR.',
  run: async ({ msg, sock, args, command }) => {
    db.setCreate('users', msg.sender, 'Subs', 0);
    const user = db.getUser(msg.sender);
    const lastSubTime = Number(user?.Subs || 0);
    if (Date.now() - lastSubTime < 30000) {
      const remainingTime = (lastSubTime + 30000) - Date.now();
      return sock.sendMessage(msg.chat, {text: `ꕥ Debes esperar *${msToTime(remainingTime)}* para volver a intentar vincular un socket.`});
    }
    ensureDir(subsPath);
    const allSubs = fs.readdirSync(subsPath, { withFileTypes: true })
      .filter((dir) => dir.isDirectory() && (fs.existsSync(path.join(subsPath, dir.name, 'auth.db')) || fs.existsSync(path.join(subsPath, dir.name, 'creds.json'))))
      .map((dir) => dir.name);
    const activeSubNumbers = new Set();
    const connections = global.conns instanceof Map
      ? [...global.conns.values()]
      : Array.isArray(global.conns) ? global.conns : Object.values(global.conns || {});
    for (const conn of connections) {
      if (conn?.user?.id) activeSubNumbers.add(cleanJid(conn.user.id));
    }
    const control = leerControl();
    if (!control.enabled) {
      return sock.sendMessage(msg.chat, {text: '⛔ La creación de sub-bots está desactivada. Usa `.activarbots` para volver a permitir conexiones.'});
    }
    const activos = activosDeConns(global.conns);
    if (activos >= control.limit) {
      return sock.sendMessage(msg.chat, {text: `⚠️ Límite de sub-bots alcanzado (${control.limit}). Usa \`.botlimit ${control.limit}\` para cambiarlo.`});
    }
    const activeSubs = allSubs.filter((num) => activeSubNumbers.has(num));
    if (activeSubs.length >= 50) {
      return sock.sendMessage(msg.chat, {text: '✐ No se han encontrado espacios disponibles para registrar un `Sub-Bot`.'});
    }
    const textoCmd = (msg?.text || msg?.body || '').trim().split(' ')[0].replace(/^[./!#]/, '').toLowerCase();
    const cmdReal = textoCmd || command;
    const isCode = /^(code|serbot|jadibot)$/.test(cmdReal);
    if (isCode && (msg.isGroup || String(msg.chat || '').endsWith('@g.us'))) {
      return sock.sendMessage(msg.chat, { text: '🔒 Solicita el código por privado al bot.' });
    }
    const fullArgs = args.join(' ');
    const separatorIndex = fullArgs.search(/[|•/]/);
    const rawPhone = separatorIndex === -1 ? fullArgs.trim() : fullArgs.slice(separatorIndex + 1).trim();
    const { telefono: phone } = await resolverTelefonoPairing({ key: msg.key, sender: msg.sender, sock, escrito: rawPhone });
    if (!phone) return sock.sendMessage(msg.chat, { text: '⚠️ No pude detectar un teléfono válido. En privado usa .code seguido de tu número completo con código de país.' });
    commandFlags[msg.sender] = true;
    // Vigilante: si en 25s no llegó código, avisar y liberar
    let yaAviso = false;
    const timerFallo = setTimeout(async () => {
      if (commandFlags[msg.sender] && !yaAviso) {
        yaAviso = true;
        delete commandFlags[msg.sender];
        // No borramos tu bot que ya tenes, solo liberamos el intento
        try { await sock.sendMessage(msg.chat, {text: '⏳ WhatsApp está tardando más de 30s en dar el código. No se borró tu bot. Esperá un toque y poné .code de nuevo.'}); } catch {}
      }
    }, 30000);
    try {
      await startSubBot(msg, sock, '', isCode, phone, msg.chat, true);
    } catch (e) {
      clearTimeout(timerFallo);
      delete commandFlags[msg.sender];
      db.setUser(msg.sender, 'Subs', 0);
      try { await sock.sendMessage(msg.chat, {text: '❌ Error al generar código: ' + String(e?.message || e).slice(0,200) + '\nPoné .code de nuevo.'}); } catch {}
      return;
    }
    db.setUser(msg.sender, 'Subs', Date.now());
  },
};
