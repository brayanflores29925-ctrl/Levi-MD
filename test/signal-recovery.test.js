/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
// ═══════════════════════════════════════════════════════════════════
//  signal-recovery.test.js — La caída que ve el dueño casi siempre es
//  una sesión Signal desincronizada, no un baneo.
//
//  Se cubre lo que evita los dos síntomas que se veían en el teléfono:
//    · mensajes que se quedan "enviando…" en un grupo;
//    · el bot que se desvincula y vuelve a arrancar en bucle.
//
//  Nada de esto abre una sesión ni toca la red.
// ═══════════════════════════════════════════════════════════════════
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { DatabaseSync } from "../src/storage/sqlite-compat.js";
import { purgarLlavesSignal, useSQLiteAuthState } from "../src/core/auth.js";
import { esErrorDeSesionSignal } from "../src/core/socket.js";
import resetsignal from "../cmds/owner/resetsignal.js";
import { componerPantalla } from "../scripts/consola.mjs";
import { sinColor } from "../src/services/consola.js";

function crearDbAuthMock() {
  const db = new DatabaseSync(":memory:");
  db.exec(`
    CREATE TABLE creds (id INTEGER PRIMARY KEY CHECK (id = 1), data TEXT NOT NULL);
    CREATE TABLE signal_keys (category TEXT NOT NULL, id TEXT NOT NULL, data TEXT NOT NULL, PRIMARY KEY (category, id));
  `);
  db.prepare("INSERT INTO creds (id, data) VALUES (1, ?)").run('{"me":{"id":"5210000000000@s.whatsapp.net"}}');
  const ins = db.prepare("INSERT INTO signal_keys (category, id, data) VALUES (?, ?, ?)");
  ins.run("pre-key", "1", '{"key":1}');
  ins.run("identity-key", "5210000000001", '{"id":1}');
  ins.run("app-state-sync-key", "AAAA", '{"keyData":"abc"}');
  ins.run("lid-mapping", "12345", '{"pn":"5210000000001"}');
  ins.run("session", "12345_1.0", '{"sess":1}');
  ins.run("sender-key", "111111@g.us::12345_1::0", '{"sk":1}');
  ins.run("sender-key-memory", "111111@g.us", '{"12345@lid":true}');
  ins.run("sender-key", "222222@g.us::12345_1::0", '{"sk":2}');
  ins.run("sender-key-memory", "222222@g.us", '{"12345@lid":true}');
  return db;
}

test("purgarLlavesSignal(chatJid) borra SOLO sender-key de ese grupo y conserva creds/pre-key/otros grupos", () => {
  const db = crearDbAuthMock();
  const res = purgarLlavesSignal(db, { chatJid: "111111@g.us" });

  assert.equal(res.senderKeys, 2);
  assert.equal(res.sessions, 0);
  assert.equal(res.total, 2);
  assert.equal(res.alcance, "111111@g.us");

  assert.equal(db.prepare("SELECT count(*) AS n FROM creds").get().n, 1);
  assert.equal(db.prepare("SELECT count(*) AS n FROM signal_keys WHERE category = 'pre-key'").get().n, 1);
  assert.equal(db.prepare("SELECT count(*) AS n FROM signal_keys WHERE category = 'identity-key'").get().n, 1);
  assert.equal(db.prepare("SELECT count(*) AS n FROM signal_keys WHERE category = 'app-state-sync-key'").get().n, 1);
  assert.equal(db.prepare("SELECT count(*) AS n FROM signal_keys WHERE category = 'session'").get().n, 1);
  assert.equal(db.prepare("SELECT count(*) AS n FROM signal_keys WHERE id LIKE '222222@g.us%'").get().n, 2);
  assert.equal(db.prepare("SELECT count(*) AS n FROM signal_keys WHERE id LIKE '111111@g.us%'").get().n, 0);
});

test("purgarLlavesSignal({ includeSessions: true }) purga sender-keys y sesiones 1:1 sin tocar creds ni pre-key", () => {
  const db = crearDbAuthMock();
  const res = purgarLlavesSignal(db, { includeSessions: true });

  assert.equal(res.senderKeys, 4);
  assert.equal(res.sessions, 1);
  assert.equal(res.total, 5);
  assert.equal(db.prepare("SELECT count(*) AS n FROM creds").get().n, 1);
  assert.equal(db.prepare("SELECT count(*) AS n FROM signal_keys WHERE category = 'pre-key'").get().n, 1);
  assert.equal(db.prepare("SELECT count(*) AS n FROM signal_keys WHERE category = 'app-state-sync-key'").get().n, 1);
  assert.equal(db.prepare("SELECT count(*) AS n FROM signal_keys WHERE category = 'session'").get().n, 0);
});

test("purgarLlavesSignal sin base no inventa borrados", () => {
  const res = purgarLlavesSignal(null, { chatJid: "x@g.us" });
  assert.deepEqual(res, { senderKeys: 0, sessions: 0, total: 0, alcance: "x@g.us" });
});

test("esErrorDeSesionSignal identifica errores de Signal y descarta errores comunes", () => {
  assert.equal(esErrorDeSesionSignal(new Error("Bad MAC Error")), true);
  assert.equal(esErrorDeSesionSignal(new Error("No Signal session found")), true);
  assert.equal(esErrorDeSesionSignal(new Error("failed to encrypt pkmsg")), true);
  assert.equal(esErrorDeSesionSignal(new Error("prekey not found")), true);
  assert.equal(esErrorDeSesionSignal({ output: { statusCode: 500 } }), false);
  assert.equal(esErrorDeSesionSignal({ message: "Bad MAC", output: { statusCode: 500 } }), true);
  assert.equal(esErrorDeSesionSignal(new Error("Connection closed 408")), false);
  assert.equal(esErrorDeSesionSignal(null), false);
});

test("useSQLiteAuthState expone resetSignalKeys sin perder saveCreds ni close", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "levi-signal-auth-"));
  try {
    const auth = await useSQLiteAuthState(dir);
    assert.equal(typeof auth.resetSignalKeys, "function");
    assert.equal(typeof auth.saveCreds, "function");
    assert.equal(typeof auth.close, "function");
    assert.deepEqual(auth.resetSignalKeys({ chatJid: "1@g.us" }), {
      senderKeys: 0,
      sessions: 0,
      total: 0,
      alcance: "1@g.us",
    });
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("comando .resetsignal es ownerOnly y llama resetSignalKeys con el alcance correcto", async () => {
  assert.equal(resetsignal.ownerOnly, true);
  assert.equal(resetsignal.category, "owner");

  const calls = [];
  let preKeysCalled = 0;
  const sock = {
    resetSignalKeys(opts) {
      calls.push(opts);
      return {
        senderKeys: 2,
        sessions: opts.includeSessions ? 3 : 0,
        total: 2,
        alcance: opts.chatJid || "todos",
      };
    },
    async uploadPreKeysToServerIfRequired() {
      preKeysCalled++;
    },
  };

  const r1 = await resetsignal.handler(sock, { arg: "", isGroup: true, chatId: "999@g.us" });
  assert.deepEqual(calls[0], { chatJid: "999@g.us", includeSessions: false });
  assert.ok(r1.includes("este grupo"));
  assert.ok(r1.includes("Credenciales"));

  const r2 = await resetsignal.handler(sock, { arg: "full", isGroup: true, chatId: "999@g.us" });
  assert.deepEqual(calls[1], { chatJid: "", includeSessions: true });
  assert.ok(r2.includes("Sesiones 1:1 purgadas › 3"));
  assert.equal(preKeysCalled, 2);
});

test("el código de vinculación se pinta en una caja fija que no se desplaza", () => {
  const registro = Array.from({ length: 40 }, (_, i) => `linea ${i}`);
  const { lineas, pie } = componerPantalla({
    estado: "activo",
    ancho: 72,
    alto: 20,
    registro,
    codigoVinculacion: { numero: "5215555555555", codigo: "ABCD-1234" },
  });
  const texto = sinColor(lineas.join("\n"));
  assert.match(texto, /tu código/);
  assert.match(texto, /A B C D - 1 2 3 4/);
  assert.match(texto, /5215555555555/);
  assert.match(pie, /teclea el código/);

  const primeras = sinColor(lineas.slice(0, 10).join("\n"));
  assert.match(primeras, /tu código/, "la caja va arriba, no se la lleva el registro");
  assert.doesNotMatch(primeras, /linea 39/, "la cola no empuja la caja fuera de pantalla");
});

test("sin código de vinculación la pantalla no inventa una caja", () => {
  const { lineas, pie } = componerPantalla({ ancho: 72, alto: 20, registro: ["hola"] });
  const texto = sinColor(lineas.join("\n"));
  assert.doesNotMatch(texto, /tu código/);
  assert.match(pie, /Ctrl\+C parar/);
});
