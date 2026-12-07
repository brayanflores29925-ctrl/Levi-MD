/**
 * Levi-MD - base Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { esElOwner, esOwner, mismoUsuario } from "../src/lib/owner-check.js";
import * as lid from "../src/lib/lid.js";
import { serializeMessage } from "../src/serialize.js";
import { buildEnrichedMessage } from "../src/commands/context.js";
import { isLiteMode, liteLimits } from "../src/lib/lite-mode.js";
import { videoDelMenu } from "../src/lib/menu-kit/menu-media.js";
import { TtlCache } from "../src/storage/cache.js";
import { CATEGORIAS } from "../src/lib/reacciones-media.js";
import { RANKINGS } from "../src/lib/ranking-diversion.js";
import * as sched from "../src/lib/scheduler.js";
import { before as modBefore } from "../cmds/moderacion.js";
import revokeCmd from "../cmds/group/revoke.js";
import db from "../src/services/ginko-db.js";
import { loadCommands } from "../src/commands/loader.js";

test("owner-check reconoce +504 9593-9120 en PN, formato humano, :device, @lid aprendido, senderPn y fromMe", () => {
  const prevOwner = process.env.OWNER_NUMBER;
  const prevGlobal = globalThis.owner;
  try {
    globalThis.owner = [];
    process.env.OWNER_NUMBER = "+504 9593-9120";
    const fakeSock = { user: { id: "50411112222:1@s.whatsapp.net" } };

    // 1. PN estándar
    assert.equal(esOwner({ senderId: "50495939120@s.whatsapp.net", sock: fakeSock }), true);
    // 2. Sufijo de dispositivo
    assert.equal(esOwner({ senderId: "50495939120:14@s.whatsapp.net", sock: fakeSock }), true);
    // 3. @lid con senderPn / participantAlt pegado
    const lidMsg = {
      sender: "99887766554433@lid",
      key: { remoteJid: "1203630001@g.us", participant: "99887766554433@lid", participantAlt: "50495939120@s.whatsapp.net" },
    };
    assert.equal(esElOwner({ msg: lidMsg, sock: fakeSock }).ok, true);
    // 4. @lid aprendido vía lid.aprender
    lid.aprender("44556677889900@lid", "50495939120@s.whatsapp.net");
    assert.equal(esOwner({ senderId: "44556677889900@lid", sock: fakeSock }), true);
    // 5. fromMe de la propia cuenta vinculada
    assert.equal(esOwner({ msg: { key: { fromMe: true, remoteJid: "123@s.whatsapp.net" } }, sock: fakeSock }), true);
    // 6. Tercero NO dueño rechazado
    assert.equal(esOwner({ senderId: "50488887777@s.whatsapp.net", sock: fakeSock }), false);
    assert.equal(esOwner({ senderId: "11223344556677@lid", sock: fakeSock }), false);
    // 7. Equivalencia MX 52 ↔ 521
    assert.equal(mismoUsuario("525512345678@s.whatsapp.net", "5215512345678"), true);
  } finally {
    if (prevOwner === undefined) delete process.env.OWNER_NUMBER;
    else process.env.OWNER_NUMBER = prevOwner;
    globalThis.owner = prevGlobal;
  }
});

test("serializeMessage().isOwner reconoce OWNER_NUMBER y participantAlt sin duplicados", () => {
  const prevOwner = process.env.OWNER_NUMBER;
  const prevGlobal = globalThis.owner;
  try {
    process.env.OWNER_NUMBER = "50495939120";
    globalThis.owner = [];
    const sock = { user: { id: "50400001111:2@s.whatsapp.net" } };
    const raw = {
      key: {
        remoteJid: "1203630002@g.us",
        participant: "77665544332211@lid",
        participantAlt: "50495939120@s.whatsapp.net",
        id: "MSG-TEST-1",
      },
      message: { conversation: ".ping" },
    };
    const ctx = serializeMessage(raw, sock);
    assert.equal(ctx.isOwner("50495939120@s.whatsapp.net"), true);
    assert.equal(ctx.isOwner(null), true);
  } finally {
    if (prevOwner === undefined) delete process.env.OWNER_NUMBER;
    else process.env.OWNER_NUMBER = prevOwner;
    globalThis.owner = prevGlobal;
  }
});

test("context.buildEnrichedMessage reenvía opts en msg.reply y desenvuelve ephemeralMessage", async () => {
  const sent = [];
  const sock = {
    sendMessage: async (jid, content, opts) => {
      sent.push({ jid, content, opts });
      return { key: { id: "OUT1" } };
    },
  };
  const full = {
    key: { remoteJid: "120363@g.us", id: "IN1", participant: "50495939120@s.whatsapp.net" },
    message: {
      ephemeralMessage: {
        message: {
          imageMessage: {
            caption: "hola @50411112222",
            mimetype: "image/jpeg",
            contextInfo: { mentionedJid: ["50411112222@s.whatsapp.net"] },
          },
        },
      },
    },
  };
  const ctx = {
    chatId: "120363@g.us",
    senderId: "50495939120@s.whatsapp.net",
    isGroup: true,
    text: "hola @50411112222",
    full,
  };
  const msg = buildEnrichedMessage(sock, ctx);
  assert.deepEqual(msg.mentionedJid, ["50411112222@s.whatsapp.net"]);
  assert.equal(msg.mimetype, "image/jpeg");
  await msg.reply("ok @50411112222", { mentions: ["50411112222@s.whatsapp.net"] });
  assert.equal(sent.length, 1);
  assert.deepEqual(sent[0].content.mentions, ["50411112222@s.whatsapp.net"]);
});

test("LITE_MODE acota límites y desactiva video de menú sin romper API", () => {
  const prevLite = process.env.LITE_MODE;
  try {
    process.env.LITE_MODE = "1";
    assert.equal(isLiteMode(), true);
    const lim = liteLimits();
    assert.ok(lim.msgStoreMax <= 300);
    assert.equal(lim.skipWelcomeCard, true);
    assert.equal(videoDelMenu(), null);

    const cache = new TtlCache(60_000, 3);
    cache.set("a", 1);
    cache.set("b", 2);
    cache.set("c", 3);
    cache.set("d", 4);
    assert.equal(cache.get("a"), undefined);
    assert.equal(cache.get("d"), 4);
  } finally {
    if (prevLite === undefined) delete process.env.LITE_MODE;
    else process.env.LITE_MODE = prevLite;
  }
});

test("scheduler: duraciones, zonas, sorteos con reacción ✅, ciclo programado, respaldo seguro y redacción", async () => {
  assert.equal(sched.parseDurationMs("30m"), 1_800_000);
  assert.equal(sched.parseDurationMs("2h"), 7_200_000);
  assert.equal(sched.parseDurationMs("15s"), 15_000);
  assert.equal(sched.isValidTimeZone("America/Tegucigalpa"), true);
  assert.equal(sched.isValidTimeZone("Invalid/Zone_XYZ"), false);

  const now = Date.now();
  const next = sched.nextTimeOccurrence("23:59", "UTC", now);
  assert.ok(Number.isFinite(next) && next > now);

  // Redacción de secretos
  const redacted = sched.redactarSecretos("token=abc12345 ghp_1234567890abcdef Bearer secret.jwt.token");
  assert.ok(!redacted.includes("abc12345"));
  assert.ok(!redacted.includes("ghp_1234567890abcdef"));
  assert.ok(!redacted.includes("secret.jwt.token"));

  // Respaldo y prevención de path traversal
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "levi-bak-"));
  try {
    const bak = sched.crearRespaldoConfig(tmpDir);
    assert.ok(fs.existsSync(bak.fullPath));
    assert.ok(sched.listarRespaldosConfig(tmpDir).includes(bak.filename));
    const bad = sched.restaurarRespaldoConfig("../../.env", tmpDir);
    assert.equal(bad.ok, false);
    const ok = sched.restaurarRespaldoConfig(bak.filename, tmpDir);
    assert.equal(ok.ok, true);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  // Sorteo + reacción ✅ + entrega en ejecutarCicloProgramado
  const testChat = `test-sched-${Date.now()}@g.us`;
  const msgId = `SORT-${Date.now()}`;
  const g = sched.addGiveaway({
    chatId: testChat,
    messageId: msgId,
    prize: "Premio Test",
    endsAt: Date.now() - 1000,
    winnersCount: 1,
  });
  const okRx = sched.registrarReaccionSorteo(
    { message: { reactionMessage: { key: { id: msgId }, text: "✅" } } },
    "50495939120@s.whatsapp.net",
  );
  assert.equal(okRx, true);
  const badRx = sched.registrarReaccionSorteo(
    { message: { reactionMessage: { key: { id: msgId }, text: "😂" } } },
    "50499998888@s.whatsapp.net",
  );
  assert.equal(badRx, false);

  const sent = [];
  const fakeSock = {
    sendMessage: async (jid, content) => { sent.push({ jid, content }); },
  };
  await sched.ejecutarCicloProgramado(fakeSock, Date.now());
  assert.ok(sent.some((s) => s.jid === testChat && /SORTEO FINALIZADO/i.test(s.content.text) && s.content.mentions?.includes("50495939120@s.whatsapp.net")));
  assert.equal(sched.getGiveaways(testChat).length, 0);
  // Limpieza defensiva si quedara algo
  sched.removeGiveaway(g.id, testChat);
});

test("seguridad: revoke.js exige groupOnly + isAdmin + botAdmin y cmds/socket no usa includes naive", () => {
  assert.equal(revokeCmd.groupOnly, true);
  assert.equal(revokeCmd.isAdmin, true);
  assert.equal(revokeCmd.botAdmin, true);
  assert.ok(revokeCmd.command.includes("revokeinvite"));

  const sockDir = path.resolve("cmds/socket");
  for (const f of fs.readdirSync(sockDir).filter((x) => x.endsWith(".js"))) {
    const src = fs.readFileSync(path.join(sockDir, f), "utf8");
    assert.equal(
      /global\.owner\.map\([^)]+\)\.includes\(msg\.sender\)/.test(src),
      false,
      `cmds/socket/${f} aún usa comparación naive con global.owner.map().includes(msg.sender)`,
    );
  }
});

test("moderacion.js before aplica antifoto y exime a administradores", async () => {
  const chatId = `test-mod-${Date.now()}@g.us`;
  db.setChat(chatId, "antifoto", 1);
  const ops = [];
  const sock = {
    user: { id: "50400001111@s.whatsapp.net" },
    sendMessage: async (jid, content) => ops.push({ jid, content }),
  };
  const meta = {
    participants: [
      { id: "50400001111@s.whatsapp.net", admin: "admin" },
      { id: "50422223333@s.whatsapp.net", admin: "admin" },
      { id: "50477776666@s.whatsapp.net", admin: null },
    ],
  };

  // Miembro normal envía foto sin caption → borrada
  await modBefore({
    msg: {
      isGroup: true,
      fromMe: false,
      isBot: false,
      chat: chatId,
      sender: "50477776666@s.whatsapp.net",
      key: { id: "IMG1", participant: "50477776666@s.whatsapp.net" },
      message: { imageMessage: { mimetype: "image/jpeg" } },
      text: "",
    },
    sock,
    groupMetadata: meta,
    isAdmins: false,
    isBotAdmins: true,
    isOwner: false,
  });
  assert.ok(ops.some((o) => o.content?.delete?.id === "IMG1"));

  // Admin envía foto → NO borrada
  ops.length = 0;
  await modBefore({
    msg: {
      isGroup: true,
      fromMe: false,
      isBot: false,
      chat: chatId,
      sender: "50422223333@s.whatsapp.net",
      key: { id: "IMG2", participant: "50422223333@s.whatsapp.net" },
      message: { imageMessage: { mimetype: "image/jpeg" } },
      text: "",
    },
    sock,
    groupMetadata: meta,
    isAdmins: true,
    isBotAdmins: true,
    isOwner: false,
  });
  assert.equal(ops.length, 0);
  db.setChat(chatId, "antifoto", 0);
});

test("cobertura completa: 44 anime + 12 fun/rankings + 55 admin (111/111) y título limpio en ranknazis", async () => {
  const anime44 = [
    "hug","kiss","pat","slap","punch","patear","poke","tickle","cuddle","bite",
    "feed","nom","smile","wink","blush","smug","happy","angry","bored","cry",
    "laugh","pout","baka","bonk","wave","nod","shrug","nope","thumbsup","handshake",
    "handhold","highfive","dance","run","sleep","yawn","lurk","stare","think",
    "facepalm","tableflip","shoot","yeet","peck",
  ];
  const fun12 = [
    "gay","feo","rankbromistas","rankgay","ranklindo","rankcornudos","ranknazis",
    "rankotaku","ranklesbianas","rankinfieles","rankfieles","ranktherian",
  ];
  const admin55 = [
    "antifoto","antivideo","antimidia","antigringo","antibot","antiflood","antimencion","antiporno",
    "addads","listads","rmads","sorteio","giveaway",
    "revokeinvite","leavegroup","joingroup","joinrequests","approvejoin","rejectjoin","addmode","vergrupo",
    "ephemeral","disappearing","groupaddprivacy","abrirgp","fechargp","afgp",
    "block","unblock","privacy","blocklist","lastseenprivacy","onlineprivacy","pfpprivacy","statusprivacy","readreceiptprivacy",
    "admin_set","activar","desactivar","setprefix","setlang","settimezone","backup","restore","logs","ping","uptime","version","plugins","enable","disable",
    "schedule","remind","horarios","addhorapg",
  ];

  for (const cat of anime44) {
    assert.ok(CATEGORIAS.includes(cat), `reacciones-media.js debe incluir '${cat}'`);
  }
  assert.equal(RANKINGS.ranknazis.titulo, "Top malos (estrictos)");

  const cmds = await loadCommands();
  for (const name of [...anime44, ...fun12, ...admin55]) {
    assert.ok(cmds.has(name), `Falta el comando requerido: ${name}`);
  }
});
