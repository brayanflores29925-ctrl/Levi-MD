/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
// ═══════════════════════════════════════════════════════════════════
//  estabilidad-socket.test.js — El ciclo completo sin WhatsApp real
//
//  Las pruebas unitarias ya cubren cola, reconexión, persistencia y LID
//  por separado. Aquí se monta el socket con un Baileys falso para fijar
//  lo que solo aparece al juntar las piezas:
//
//    · arranque → listo → mensaje entrante → envío por cola;
//    · la pareja LID ↔ teléfono aprendida en tráfico sobrevive;
//    · una caída pausa la cola y la reconexión usa el socket nuevo;
//    · un envío hecho con la referencia vieja no muere con ese socket;
//    · el apagado no deja reconexiones programadas;
//    · las cachés de identidad tienen techo en un host pequeño.
// ═══════════════════════════════════════════════════════════════════

process.env.LOG_FILE = "0";
process.env.SHIN_ESTILO = "0";

import { test, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { createEngine } from "../src/core/engine.js";
import { connectSocket } from "../src/core/socket.js";
import { useSQLiteAuthState } from "../src/core/auth.js";
import { getDatabase } from "../src/storage/database.js";
import { crearBackendIdentidades } from "../src/storage/identities.js";
import * as lid from "../src/lib/lid.js";
import { DisconnectReason } from "baileys";

const logOriginal = console.log;
console.log = () => {};
after(() => { console.log = logOriginal; });

const PN = "5215511111111@s.whatsapp.net";
const LID = "123456789012345@lid";

function emisor() {
  const mapa = new Map();
  return {
    on(ev, fn) {
      if (!mapa.has(ev)) mapa.set(ev, []);
      mapa.get(ev).push(fn);
    },
    emit(ev, ...args) {
      for (const fn of [...(mapa.get(ev) || [])]) fn(...args);
    },
    removeAllListeners() { mapa.clear(); },
  };
}

/** Socket con la forma mínima que toca connectSocket. */
function socketFalso(registro) {
  const s = {
    ev: emisor(),
    ws: { isOpen: true, close() { this.isOpen = false; } },
    user: { id: "5215500000000:1@s.whatsapp.net", lid: "999999999999999:1@lid", name: "Lab" },
    enviados: [],
    async sendMessage(jid, content) {
      if (!s.ws.isOpen) throw new Error("Connection Closed");
      s.enviados.push({ jid, content });
      return { key: { id: "salida-" + s.enviados.length, remoteJid: jid, fromMe: true } };
    },
    async relayMessage(jid, message) {
      if (!s.ws.isOpen) throw new Error("Connection Closed");
      s.enviados.push({ jid, message, relay: true });
      return "relay-" + s.enviados.length;
    },
    async sendPresenceUpdate() {},
    async groupFetchAllParticipating() { return {}; },
    async groupMetadata() { return { participants: [] }; },
    async onWhatsApp() { return []; },
    end() { s.ws.isOpen = false; },
  };
  registro.push(s);
  return s;
}

function motorDePrueba() {
  return createEngine({
    throttler: {
      baseDelayMs: 1,
      minDelayMs: 1,
      maxDelayMs: 2,
      circadiano: false,
      warmUpStartMsgsPerDay: 10000,
    },
    ritmo: { activo: false },
    sesion: { calma: { duracionMs: 0 }, descanso: { horas: 0 } },
  });
}

/** Deja credenciales marcadas como registradas, como tras vincular. */
async function prepararSesion(dir) {
  const auth = await useSQLiteAuthState(dir);
  auth.state.creds.registered = true;
  await auth.saveCreds();
  auth.close();
}

async function esperar(ms) {
  await new Promise((r) => setTimeout(r, ms));
}

/** Espera una condición con tope; devuelve true en cuanto se cumple. */
async function esperarHasta(condicion, topeMs = 10000, pasoMs = 50) {
  const fin = Date.now() + topeMs;
  while (Date.now() < fin) {
    if (condicion()) return true;
    await esperar(pasoMs);
  }
  return condicion();
}

async function conLaboratorio(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "shin-estabilidad-"));
  const dbPath = path.join(dir, "shin.db");
  const antes = process.env.SHIN_DB_PATH;
  process.env.SHIN_DB_PATH = dbPath;
  const fabricados = [];
  const recibidos = [];
  const engine = motorDePrueba();
  try {
    // Como boot/index.js: la persistencia queda conectada antes de que
    // llegue el primer mensaje.
    lid.reiniciar();
    lid.conectarBackend(crearBackendIdentidades(getDatabase().db));
    await prepararSesion(path.join(dir, "session"));
    const modulo = connectSocket(engine, {
      sessionDir: path.join(dir, "session"),
      deps: {
        makeSocket: () => socketFalso(fabricados),
        fetchVersion: async () => ({ version: [2, 3000, 0] }),
      },
      onMessage: async (s, m) => { recibidos.push(m); },
    });
    const sock = await modulo.start();
    engine.setSock(sock);
    await fn({ dir, dbPath, engine, modulo, fabricados, recibidos, sock });
  } finally {
    try { await engine.shutdown(); } catch { /* ya apagado */ }
    try { getDatabase().close(); } catch { /* pudo no abrirse */ }
    if (antes === undefined) delete process.env.SHIN_DB_PATH;
    else process.env.SHIN_DB_PATH = antes;
    lid.reiniciar();
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

function mensajeEntrante(id, extra = {}) {
  return {
    key: { remoteJid: "120363000000000000@g.us", id, participant: LID, participantAlt: PN },
    message: { conversation: "hola" },
    messageTimestamp: Math.floor(Date.now() / 1000),
    ...extra,
  };
}

test("arranque, tráfico y envío pasan por el motor y la cola", async () => {
  await conLaboratorio(async ({ engine, fabricados, recibidos, sock }) => {
    sock.ev.emit("connection.update", { connection: "open" });
    await esperar(20);

    assert.equal(fabricados.length, 1, "se fabrica un socket");
    assert.equal(engine.getState(), engine.LIFECYCLE.RUNNING, "llega a RUNNING");
    assert.equal(engine.getSock(), sock, "el watchdog puede ver el socket");

    sock.ev.emit("messages.upsert", { type: "notify", messages: [mensajeEntrante("m-1")] });
    await esperar(20);
    assert.equal(recibidos.length, 1, "el mensaje llega al router");
    assert.equal(lid.pnDeLid(LID), PN, "aprende la pareja del propio mensaje");

    const enviado = await sock.sendMessage(PN, { text: "respuesta" });
    assert.match(enviado.key.id, /^salida-/);
    assert.equal(sock.enviados.length, 1, "sale por la cola anti-ban");
    assert.equal(sock.enviados[0].content.text, "respuesta");
  });
});

test("la pareja LID aprendida sobrevive a un reinicio con la misma base", async () => {
  await conLaboratorio(async ({ dbPath, sock }) => {
    sock.ev.emit("connection.update", { connection: "open" });
    await esperar(10);
    sock.ev.emit("messages.upsert", { type: "notify", messages: [mensajeEntrante("m-2")] });
    await esperar(20);

    const db = getDatabase();
    assert.equal(lid.estadisticas().persistencia, true, "el backend estaba conectado");
    const filas = db.db.prepare("SELECT lid, pn FROM identities").all();
    assert.ok(
      filas.some((f) => f.lid === LID && f.pn === PN),
      "la pareja del mensaje quedó escrita al aprenderla",
    );

    // Reinicio simulado: se vacía la memoria y se vuelve a leer la base.
    lid.reiniciar();
    lid.conectarBackend(crearBackendIdentidades(db.db));

    assert.equal(lid.pnDeLid(LID), PN, "la base devuelve la pareja sin memoria");
    assert.equal(lid.estadisticas().guardadas, filas.length, "la tabla conserva las parejas");

    // La economía se escribe con el LID y se lee con el teléfono.
    const { default: ginko } = await import("../src/services/ginko-db.js");
    const chat = "120363000000000000@g.us";
    ginko.setChatUser(chat, LID, "coins", 25);
    ginko.setUser(LID, "name", "Shin");
    assert.equal(ginko.getChatUser(chat, PN).coins, 25);
    assert.equal(ginko.getUser(PN).name, "Shin");
    assert.ok(fs.existsSync(dbPath), "la base temporal existe");
  });
});

test("al caer la conexión la cola se pausa y al volver sale lo pendiente", async () => {
  await conLaboratorio(async ({ engine, fabricados, sock }) => {
    sock.ev.emit("connection.update", { connection: "open" });
    await esperar(10);
    sock.ev.emit("connection.update", {
      connection: "close",
      lastDisconnect: { error: { output: { statusCode: DisconnectReason.connectionClosed } } },
    });
    await esperar(10);

    assert.deepEqual(engine.getSendQueue().motivos(), ["conexion"], "pausa con motivo");
    let salio = false;
    const pendiente = sock.sendMessage(PN, { text: "pendiente" }).then((r) => { salio = true; return r; });
    await esperar(100);
    assert.equal(salio, false, "no se intenta contra el socket cerrado");

    const reconecto = await esperarHasta(() => fabricados.length === 2);
    assert.equal(reconecto, true, "reconecta con credenciales");
    const nuevo = fabricados[1];
    nuevo.ev.emit("connection.update", { connection: "open" });

    await pendiente;
    assert.equal(salio, true, "el pendiente sale al volver");
    assert.equal(nuevo.enviados.length, 1, "y sale por el socket nuevo");
    assert.equal(sock.enviados.length, 0, "no se reintenta en el viejo");
    assert.equal(engine.getSendQueue().isPaused(), false, "la cola vuelve a andar");
  });
});

test("un envío hecho con la referencia vieja usa el socket vigente", async () => {
  await conLaboratorio(async ({ fabricados, sock }) => {
    sock.ev.emit("connection.update", { connection: "open" });
    await esperar(10);
    sock.ev.emit("connection.update", {
      connection: "close",
      lastDisconnect: { error: { output: { statusCode: DisconnectReason.connectionClosed } } },
    });
    const reconecto = await esperarHasta(() => fabricados.length === 2);
    assert.equal(reconecto, true, "hay un socket nuevo");
    const nuevo = fabricados[1];
    nuevo.ev.emit("connection.update", { connection: "open" });

    // Se llama con el socket caído a propósito: la respuesta debe salir
    // por el que esté vivo cuando la cola ejecute la tarea.
    await sock.sendMessage(PN, { text: "tardía" });
    assert.equal(nuevo.enviados.length, 1, "se entrega por la conexión vigente");
    assert.equal(sock.enviados.length, 0, "no se pierde con el socket cerrado");
  });
});

test("el watchdog ve la conexión abierta y cierra una sesión colgada", async () => {
  await conLaboratorio(async ({ engine, sock }) => {
    const { createWatchdog } = await import("../src/services/watchdog.js");
    sock.ev.emit("connection.update", { connection: "open" });
    await esperar(10);

    let cierres = 0;
    sock.ws.close = () => { cierres += 1; sock.ws.isOpen = false; };
    const watchdog = createWatchdog(engine, {
      intervalMs: 1000,
      stuckThresholdMs: 1,
      riskThreshold: 1000,
      maxRisk: 2000,
    });
    await esperar(20);
    await watchdog.check();

    assert.equal(cierres, 1, "con ws.isOpen el watchdog sí puede reconectar");
  });
});

test("el apagado cancela la reconexión pendiente", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "shin-apagado-"));
  const fabricados = [];
  const engine = motorDePrueba();
  try {
    await prepararSesion(path.join(dir, "session"));
    const modulo = connectSocket(engine, {
      sessionDir: path.join(dir, "session"),
      deps: {
        makeSocket: () => socketFalso(fabricados),
        fetchVersion: async () => ({ version: [2, 3000, 0] }),
      },
    });
    const sock = await modulo.start();
    engine.setSock(sock);
    sock.ev.emit("connection.update", { connection: "open" });
    await esperar(10);
    sock.ev.emit("connection.update", {
      connection: "close",
      lastDisconnect: { error: { output: { statusCode: DisconnectReason.connectionClosed } } },
    });
    await engine.shutdown();
    const antes = fabricados.length;
    await esperar(3500);
    assert.equal(fabricados.length, antes, "no nace un socket después del apagado");
  } finally {
    try { await engine.shutdown(); } catch { /* ya apagado */ }
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("la memoria de identidades tiene techo para un host pequeño", () => {
  lid.reiniciar();
  const total = 4300;
  for (let i = 0; i < total; i++) {
    lid.aprender(`${100000000000000 + i}@lid`, `52155${String(1000000 + i).slice(-7)}@s.whatsapp.net`);
  }
  const stats = lid.estadisticas();
  assert.ok(stats.enMemoria <= 4096, `la caché no puede pasar de 4096: ${stats.enMemoria}`);
  assert.equal(lid.pnDeLid(`${100000000000000 + total - 1}@lid`) !== "", true, "lo reciente sigue");
  assert.equal(lid.pnDeLid("100000000000000@lid"), "", "lo más viejo se olvida");
  lid.reiniciar();
});
