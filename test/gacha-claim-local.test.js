/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const dir = mkdtempSync(path.join(tmpdir(), "shin-gacha-test-"));
process.env.SHIN_DB_PATH = path.join(dir, "test.db");
const { default: db } = await import("../src/services/ginko-db.js");
const { default: claim } = await import("../cmds/gacha/claim.js");
const { sendNativeQuickReply } = await import("../src/lib/native-reply.js");
const { parseButtonResponse } = await import("../src/commands/interactive.js");

const chat = "gacha-test@g.us";
const id = "815839";
const charKey = `${chat}__${id}`;
const sender = "123456@s.whatsapp.net";
let replies = [];
let sent = [];
const sock = { sendMessage: async (...args) => { sent.push(args); } };
function resetRoll({ expiresAt = Date.now() + 60000, reservedBy = sender, reservedUntil = Date.now() + 20000 } = {}) {
  db.setCharacter(charKey, { name: "Aru", value: 100 });
  db.setChat(chat, "rolls", { roll1: { id, charKey, token: "abc123", expiresAt, reservedBy, reservedUntil } });
  db.setChatUser(chat, sender, "lastClaim", 0);
  replies = []; sent = [];
}
async function run({ user = sender, text = "abc123", quoted } = {}) {
  await claim.run({ msg: { chat, sender: user, quoted, reply: async s => replies.push(s) }, sock, usedPrefix: ".", command: "claim", text });
}

test("base de personajes conserva y actualiza datos", () => {
  db.setCharacter(charKey, { name: "Aru", value: 100 });
  db.setCreate("characters", charKey, "name", "Otro");
  db.setCreate("characters", charKey, "votes", 4);
  assert.deepEqual(db.getCharacter(charKey), { name: "Aru", value: 100, votes: 4 });
  db.setChatUser(chat, sender, "characters", [id]);
  assert.deepEqual(db.getChatUser(chat, sender).characters, [id]);
});

test("botón reclama la tirada exacta y guarda propietario y cooldown", async () => {
  resetRoll(); await run();
  assert.equal(db.getCharacter(charKey).user, sender);
  assert.ok(db.getChatUser(chat, sender).lastClaim > Date.now());
  assert.ok(db.getChatUser(chat, sender).characters.includes(id));
  assert.equal(db.getChat(chat).rolls.roll1.claimed, true);
  assert.match(sent[0][1].text, /reclamado/);
});

test("cita funciona; otro usuario no puede reclamar durante la reserva", async () => {
  resetRoll(); await run({ user: "789@s.whatsapp.net" });
  assert.match(replies[0], /protegido/);
  assert.equal(db.getCharacter(charKey).user, undefined);
  await run({ text: "", quoted: { id: "roll1" } });
  assert.equal(db.getCharacter(charKey).user, sender);
});

test("rechaza tokens ajenos y tiradas caducadas", async () => {
  resetRoll(); await run({ text: "equivocado" });
  assert.match(replies[0], /válido/);
  resetRoll({ expiresAt: Date.now() - 1, reservedUntil: Date.now() - 100 });
  await run(); assert.match(replies[0], /expirado/);
  assert.equal(db.getCharacter(charKey).user, undefined);
});

test("una tarjeta sin imagen disponible falla para activar el envío alternativo", async () => {
  const r = await sendNativeQuickReply({ sock: { relayMessage() {} }, jid: chat, imageBuffer: Buffer.from("x"), requireImage: true });
  assert.equal(r.sent, false);
});

test("respuesta nativa conserva el identificador y el token", () => {
  const msg = { message: { interactiveResponseMessage: { nativeFlowResponseMessage: { paramsJson: JSON.stringify({ id: ".claim:abc123" }) } } } };
  assert.equal(parseButtonResponse(msg), ".claim:abc123");
});

process.on("exit", () => rmSync(dir, { recursive: true, force: true }));

test("paquetes de stickers: crear, listar y actualizar con la API de comandos", async () => {
  const { default: newpack } = await import("../cmds/stickers/newpack.js");
  const { default: packlist } = await import("../cmds/stickers/packlist.js");
  let msgs = [];
  const m = { sender: "525512345678@s.whatsapp.net", chat, pushName: "Usuario", reply: async text => msgs.push(text) };
  const s = { user: { id: "123456@s.whatsapp.net" }, sendMessage: async (_, content) => msgs.push(content.text) };
  await newpack.run({ msg: m, sock: s, args: ["Prueba"], usedPrefix: "." });
  assert.match(msgs[0], /creado exitosamente/);
  assert.equal(db.getStickersPack(m.sender).packs[0].name, "Prueba");
  assert.ok(db.getStickersPack().some(row => row.id === m.sender));
  msgs = []; await packlist.run({ msg: m, sock: s });
  assert.match(msgs[0], /Prueba/);
});

test("eliminación de chat_user solo acepta tabla y claves explícitas", () => {
  db.setChatUser(chat, sender, "coins", 4);
  assert.throws(() => db.deletedb("users", chat, sender));
  db.deletedb("chatuser", chat, sender);
  assert.equal(db.getChatUser(chat, sender).coins, 0);
});
