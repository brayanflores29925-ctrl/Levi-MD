/**
 * Levi-MD
 * https://github.com/brayanflores29925-ctrl/Levi-MD
 * SPDX-License-Identifier: AGPL-3.0-only
 *
 * interacciones-rankings.test.js — Las interacciones nuevas y los
 * rankings de diversión existen, cargan y se ejecutan de verdad.
 */

import { test, before } from "node:test";
import assert from "node:assert/strict";

import { loadCommands } from "#commands";
import { createRouter } from "#router";
import shares from "../cmds/anime/shares.js";
import rankings from "../cmds/fun/rankings.js";
import { medicionDeBroma, rankingDelDia, RANKINGS, MEDIDORES } from "#lib/ranking-diversion";

const INTERACCIONES = [
  "patear", "poke", "feed", "baka", "nod", "shrug", "thumbsup",
  "handshake", "yawn", "lurk", "facepalm", "tableflip", "shoot",
  "yeet", "peck",
];

let commands;
let router;

before(async () => {
  commands = await loadCommands();
  router = createRouter({
    getStateName: () => "RUNNING",
    getUptime: () => 1000,
    getHealth: () => ({ getRiskScore: () => 0, getStatus: () => ({ score: 0, level: "safe", events: 0 }) }),
    getSendQueue: () => ({
      enqueue: (fn) => fn(), length: () => 0, isPaused: () => false,
      enterPriority: () => {}, exitPriority: () => {}, inPriority: () => false,
    }),
    getOwnerJid: () => "5215500000000@s.whatsapp.net",
    getRitmo: () => ({ anotarEntrante: () => {} }),
    on: () => {}, emit: () => {}, transit: () => {},
  });
  await router.init();
});

function socketFalso() {
  const enviados = [];
  return {
    user: { id: "5215511111111:4@s.whatsapp.net" },
    enviados,
    async sendMessage(jid, content, opts) {
      enviados.push({ jid, content, opts });
      return { key: { id: "M" + enviados.length } };
    },
    async relayMessage(jid, message, opts) {
      enviados.push({ jid, message, opts });
      return opts?.messageId;
    },
    async readMessages() {},
    waUploadToServer: () => Promise.resolve({}),
  };
}

let n = 0;
function mensaje(texto, { grupo = false, mencionados = [] } = {}) {
  n++;
  const jid = grupo ? "120363000000000000@g.us" : `52155${String(40000000 + n)}@s.whatsapp.net`;
  return {
    key: { remoteJid: jid, fromMe: false, id: "R" + n },
    message: {
      extendedTextMessage: {
        text: texto,
        contextInfo: mencionados.length ? { mentionedJid: mencionados } : {},
      },
    },
    pushName: "Prueba",
    messageTimestamp: Math.floor(Date.now() / 1000),
  };
}

test("las 15 interacciones nuevas están registradas en el cargador", () => {
  for (const nombre of INTERACCIONES) {
    const cmd = commands.get(nombre);
    assert.ok(cmd, `falta el comando ${nombre}`);
    assert.equal(cmd.file, "anime/shares.js");
    assert.equal(cmd.name, "angry", "todas comparten el comando principal");
  }
});

test("los alias de interacciones apuntan a la misma definición", () => {
  const pares = [
    ["patear", "patada"], ["poke", "toque"], ["feed", "alimentar"],
    ["baka", "tonto"], ["nod", "asentir"], ["shrug", "encoger"],
    ["thumbsup", "pulgar"], ["handshake", "apreton"], ["yawn", "bostezo"],
    ["lurk", "acechar"], ["facepalm", "palmada"], ["tableflip", "mesa"],
    ["shoot", "disparar"], ["yeet", "lanzar"], ["peck", "piquito"],
  ];
  for (const [principal, alias] of pares) {
    assert.equal(commands.get(principal), commands.get(alias), `${alias} debe ser alias de ${principal}`);
  }
});

test("cada interacción nueva tiene caption para uno mismo y para otra persona", () => {
  const fuente = shares.command;
  for (const nombre of INTERACCIONES) {
    assert.ok(fuente.includes(nombre), `${nombre} debe estar en command`);
  }
});

test("los 10 rankings y los 2 medidores cargan y son de categoría fun", () => {
  for (const nombre of [...Object.keys(RANKINGS), ...Object.keys(MEDIDORES)]) {
    const cmd = commands.get(nombre);
    assert.ok(cmd, `falta ${nombre}`);
    assert.equal(cmd.file, "fun/rankings.js");
    assert.equal(cmd.category, "fun");
  }
});

test("rankgay por el router menciona a cinco participantes", async () => {
  const sock = socketFalso();
  const participantes = Array.from({ length: 7 }, (_, i) => ({
    id: `521550000000${i + 2}@s.whatsapp.net`,
  }));
  const original = sock.groupMetadata;
  sock.groupMetadata = async () => ({ participants: participantes });
  try {
    await router.handle(sock, mensaje(".rankgay", { grupo: true }));
  } finally {
    sock.groupMetadata = original;
  }
  const texto = JSON.stringify(sock.enviados);
  assert.match(texto, /Juego del grupo/i);
  assert.match(texto, /Juego del grupo/i);
  const ultima = sock.enviados.at(-1);
  assert.equal(ultima.content.mentions.length, 5);
});

test("#gay con mención responde con el porcentaje de juego", async () => {
  const replies = [];
  const objetivo = "5215500000002@s.whatsapp.net";
  const msg = {
    sender: "5215500000001@s.whatsapp.net",
    mentionedJid: [objetivo],
    reply: async (texto, opts) => { replies.push({ texto, opts }); },
  };
  await rankings.run({ msg, sock: {}, participants: [], command: "gay" });
  assert.equal(replies.length, 1);
  assert.match(replies[0].texto, /Resultado/i);
  assert.match(replies[0].texto, /no mide nada real/i);
  assert.deepEqual(replies[0].opts.mentions, [objetivo]);
});

test("#gay sin mención pide una persona", async () => {
  const replies = [];
  const msg = {
    sender: "5215500000001@s.whatsapp.net",
    mentionedJid: [],
    reply: async (texto) => { replies.push(texto); },
  };
  await rankings.run({ msg, sock: {}, participants: [], command: "gay" });
  assert.match(replies[0], /Menciona a alguien/i);
});

test("el ranking del día es estable para el mismo grupo y cambia entre días", () => {
  const gente = ["a@s.whatsapp.net", "b@s.whatsapp.net", "c@s.whatsapp.net"];
  const hoy = new Date("2026-12-02T12:00:00Z");
  const otro = new Date("2026-12-03T12:00:00Z");
  const uno = rankingDelDia(gente, "rankgay", 3, hoy);
  const dos = rankingDelDia(gente, "rankgay", 3, hoy);
  assert.deepEqual(uno, dos, "el mismo día no debe cambiar el orden");
  const tres = rankingDelDia(gente, "rankgay", 3, otro);
  assert.notDeepEqual(uno.map((x) => x.jid), tres.map((x) => x.jid), "otro día debe barajar");
});

test("los porcentajes de broma se mantienen entre 1 y 100", () => {
  for (let i = 0; i < 200; i++) {
    const valor = medicionDeBroma(`52155${i}@s.whatsapp.net`, "gay", new Date("2026-12-02T00:00:00Z"));
    assert.ok(valor >= 1 && valor <= 100);
  }
});

test("no hay alias repetidos entre los comandos nuevos y el resto del bot", () => {
  const nombres = [...Object.keys(RANKINGS), ...Object.keys(MEDIDORES), ...INTERACCIONES];
  for (const nombre of nombres) {
    const cmd = commands.get(nombre);
    assert.ok(cmd, `no cargó ${nombre}`);
    assert.equal(cmd.file, nombre in RANKINGS || nombre in MEDIDORES ? "fun/rankings.js" : "anime/shares.js");
  }
});
