/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
import { test } from "node:test";
import assert from "node:assert/strict";

import { createEngine } from "#engine";
import { serializeMessage } from "#serialize";
import { createRouter } from "#router";

function makeFakeSock() {
  const sent = [];
  return {
    user: { id: "521234567890:4@s.whatsapp.net", name: "Shin" },
    sent,
    async sendMessage(jid, content, opts) {
      sent.push({ jid, content, opts });
      return { key: { id: "FAKE" + sent.length } };
    },
  };
}

function makeMessage(text, overrides) {
  return {
    key: {
      remoteJid: overrides?.remoteJid || "521234567890@s.whatsapp.net",
      participant: overrides?.participant || "521234567890@s.whatsapp.net",
      fromMe: overrides?.fromMe || false,
      id: "MSG" + Math.random().toString(36).slice(2),
    },
    message: { conversation: text },
    pushName: "Owner",
    messageTimestamp: Math.floor(Date.now() / 1000),
    ...overrides,
  };
}

test("un estado publicado dentro de un grupo no se procesa como comando", async () => {
  const sock = makeFakeSock();
  const router = createRouter(sock, createEngine());
  const estado = makeMessage(".ping", { isGroupStatus: true, statusKind: "group", remoteJid: "120363000000000000@g.us" });
  await router.handle(sock, estado);

  assert.equal(sock.sent.length, 0, "el texto de un estado de grupo no puede disparar un comando");

  // Sin esas dos marcas, el mismo mensaje sí sigue su curso normal.
  const normal = makeMessage(".ping", { remoteJid: "120363000000000000@g.us" });
  assert.equal(serializeMessage(normal, sock).text, ".ping");
  await router.handle(sock, normal);
});

test("serializeMessage extrae texto y args", () => {
  const sock = makeFakeSock();
  const ctx = serializeMessage(makeMessage(".ping hola mundo"), sock);
  assert.equal(ctx.text, ".ping hola mundo");
  assert.equal(ctx.args.join(" "), "hola mundo");
  assert.equal(ctx.arg, "hola mundo");
  assert.equal(ctx.isGroup, false);
});

test("serializeMessage detecta grupos", () => {
  const sock = makeFakeSock();
  const ctx = serializeMessage(makeMessage(".ping", { remoteJid: "1203630442@g.us" }), sock);
  assert.equal(ctx.isGroup, true);
});

test("router ignora mensajes sin prefijo y acepta órdenes de la cuenta vinculada", async () => {
  const engine = createEngine();
  const router = await (async () => { const r = createRouter(engine); await r.init(); return r; })();
  const sock = makeFakeSock();

  await router.handle(sock, makeMessage("hola que tal"));
  assert.equal(sock.sent.length, 0, "no debe responder sin prefijo");

  const fakeMsg = makeMessage(".ping", { fromMe: true });
  fakeMsg.key.fromMe = true;
  await router.handle(sock, fakeMsg);
  assert.equal(sock.sent.length, 1, "la cuenta vinculada puede usar comandos");
});

test("router ejecuta .ping y envía respuesta", async () => {
  const engine = createEngine();
  const router = await (async () => { const r = createRouter(engine); await r.init(); return r; })();
  const sock = makeFakeSock();

  await router.handle(sock, makeMessage(".ping"));
  assert.equal(sock.sent.length, 1, "debe enviar respuesta");
  assert.ok(sock.sent[0].content.text.includes("Pong"), "respuesta contiene Pong");
});

test("router cooldown bloquea repetición inmediata", async () => {
  const engine = createEngine();
  const router = await (async () => { const r = createRouter(engine); await r.init(); return r; })();
  const sock = makeFakeSock();

  const msg = () => makeMessage(".ping", { remoteJid: "999999999@s.whatsapp.net" });
  await router.handle(sock, msg());
  assert.equal(sock.sent.length, 1);
  await router.handle(sock, msg());
  assert.equal(sock.sent.length, 1, "cooldown debe bloquear el segundo");
});

test("router carga .menu con formato", async () => {
  const engine = createEngine();
  engine.setOwnerJid("521234567890@s.whatsapp.net");
  const router = await (async () => { const r = createRouter(engine); await r.init(); return r; })();
  const sock = makeFakeSock();

  await router.handle(sock, makeMessage(".menu"));
  // El menú sale en dos partes: la portada con el texto y, debajo, la lista
  // de categorías. Por eso puede haber más de un mensaje.
  assert.ok(sock.sent.length >= 1, "menu debe enviar");
  const text = sock.sent[0].content.caption || sock.sent[0].content.text || "";
  assert.ok(text.includes("LEVI-MD"), "menu contiene nombre");
  // Los comandos ya no van en el texto: van en la hoja de categorías que se
  // manda debajo (`.menu <categoría>`). El texto anuncia cuántos hay.
  assert.ok(text.includes("Comandos"), "menu dice cuántos comandos hay");
});

test("router responde a comandos en grupos modernos y con guiones", async () => {
  const engine = createEngine();
  const router = await (async () => { const r = createRouter(engine); await r.init(); return r; })();
  const sock = makeFakeSock();

  // Grupo moderno
  const groupMsg1 = makeMessage(".ping", {
    remoteJid: "120363028383838383@g.us",
    participant: "5215512345678:2@s.whatsapp.net",
  });
  await router.handle(sock, groupMsg1);
  assert.equal(sock.sent.length, 1, "debe responder en grupo moderno");
  assert.equal(sock.sent[0].jid, "120363028383838383@g.us");

  // Grupo con guión (legacy)
  const groupMsg2 = makeMessage(".ping", {
    remoteJid: "5215512345678-16283929@g.us",
    participant: "5215587654321@s.whatsapp.net",
  });
  await router.handle(sock, groupMsg2);
  assert.equal(sock.sent.length, 2, "debe responder en grupo con guión");
  assert.equal(sock.sent[1].jid, "5215512345678-16283929@g.us");
});

test("router responde en grupos cuando el mensaje viene envuelto en viewOnce / ephemeral", async () => {
  const engine = createEngine();
  const router = await (async () => { const r = createRouter(engine); await r.init(); return r; })();
  const sock = makeFakeSock();

  const wrappedMsg = {
    key: {
      remoteJid: "120363028383838383@g.us",
      participant: "5215511223344@s.whatsapp.net",
      fromMe: false,
      id: "WRP1",
    },
    message: {
      viewOnceMessageV2: {
        message: {
          extendedTextMessage: {
            text: ".ping",
          },
        },
      },
    },
    pushName: "GroupUser",
    messageTimestamp: Math.floor(Date.now() / 1000),
  };

  await router.handle(sock, wrappedMsg);
  assert.equal(sock.sent.length, 1, "debe responder a mensajes desenvueltos");
  assert.ok(sock.sent[0].content.text.includes("Pong"));
});

