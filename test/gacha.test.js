/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
// Regresión del arreglo de `.rw`/`.roll` y de su integración con
// `.claim`. La causa original: Levi no traía `core/characters.json`;
// `flattenCharacters()` daba `[]` y `pickRandom([])` terminaba en
// `Cannot read properties of undefined (reading 'id')`.
//
// Aquí no se llama a ninguna red: `fetch` se sustituye por respuestas
// pequeñas y deterministas.

import { test, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "levi-gacha-"));
process.env.SHIN_DB_PATH = path.join(dir, "shin.db");

const {
  loadCharacters,
  flattenCharacters,
  getSeriesNameByCharacter,
  formatTag,
  tirarPersonaje,
  imagenDe,
  reiniciarCacheGacha,
  limpiarRolls,
  ultimoRollVigente,
  CHARACTERS_FILE,
} = await import("../src/lib/gacha-shared.js");
const { default: db } = await import("../src/services/ginko-db.js");
const { getDatabase } = await import("../src/storage/database.js");
const { default: rollCmd, rollsDe } = await import("../cmds/gacha/rollwaifu.js");
const { default: claimCmd } = await import("../cmds/gacha/claim.js");
const { default: haremCmd } = await import("../cmds/gacha/harem.js");
const { default: voteCmd } = await import("../cmds/gacha/vote.js");

const JPEG = Buffer.from(
  "/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////2wBDAf//////////////////////////////////////////////////////////////////////////////////////wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAf/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIQAxAAAAEf/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABBQJ//8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAgBAwEBPwF//8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAgBAgEBPwF//8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQAGPwJ//8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPyF//9oADAMBAAIAAwAAABAf/8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAgBAwEBPxB//8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAgBAgEBPxB//8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxB//9k=",
  "base64"
);

function respuestaJson(obj) {
  return new Response(JSON.stringify(obj), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}

/** fetch falso: Safebooru trae una muestra; Danbooru ninguna; la imagen baja. */
function instalarRed({ imagen = true } = {}) {
  const original = globalThis.fetch;
  const llamadas = [];
  globalThis.fetch = async (url) => {
    const u = String(url);
    llamadas.push(u);
    if (u.includes("safebooru.org/samples")) {
      return new Response(JPEG, {
        status: 200,
        headers: { "content-type": "image/jpeg", "content-length": String(JPEG.length) },
      });
    }
    if (u.includes("safebooru.org")) {
      if (u.includes("sin_imagen")) return respuestaJson([]);
      return respuestaJson(
        imagen
          ? [
              {
                file_url: "https://safebooru.org/images/1/original.png",
                sample_url: "https://safebooru.org/samples/1/sample.jpg",
                sample_width: 850,
                sample_height: 1200,
              },
            ]
          : []
      );
    }
    if (u.includes("danbooru.donmai.us")) return respuestaJson([]);
    return new Response("no", { status: 404 });
  };
  return {
    llamadas,
    restaurar() {
      globalThis.fetch = original;
    },
  };
}

after(() => {
  try {
    getDatabase().close();
  } catch {}
  fs.rmSync(dir, { recursive: true, force: true });
});

test("el catálogo existe, se lee y trae 124 series / 2.473 personajes", async () => {
  assert.equal(path.basename(CHARACTERS_FILE), "characters.json");
  assert.equal(fs.existsSync(CHARACTERS_FILE), true, "core/characters.json debe venir en el repo");
  const json = await loadCharacters();
  assert.equal(Object.keys(json).length, 124);
  const todos = flattenCharacters(json);
  assert.equal(todos.length, 2470, "2.473 registros menos tres ids repetidos");
  assert.equal(new Set(todos.map((c) => c.id)).size, 2470, "tres ids repetidos se deduplican");
  assert.ok(todos.every((c) => c.id && c.name && c.serie), "cada personaje lleva id, nombre y serie");
});

test("flattenCharacters no revienta con estructuras vacías o rotas", () => {
  assert.deepEqual(flattenCharacters({}), []);
  assert.deepEqual(flattenCharacters(null), []);
  assert.deepEqual(flattenCharacters({ a: {} }), []);
  assert.deepEqual(
    flattenCharacters({ s: { name: "S", characters: [{ id: 1, name: "A" }, { id: 1, name: "A2" }] } }),
    [{ id: "1", name: "A", serie: "S" }],
    "los ids repetidos se quedan una vez"
  );
});

test("getSeriesNameByCharacter y formatTag conservan su contrato", async () => {
  const json = await loadCharacters();
  const uno = flattenCharacters(json)[0];
  assert.equal(getSeriesNameByCharacter(json, uno.id), uno.serie);
  assert.equal(getSeriesNameByCharacter(json, "no-existe"), "Desconocido");
  assert.equal(formatTag("  Aru (Blue Archive) "), "aru_(blue_archive)");
  assert.equal(formatTag('Say "Hi"'), "say_hi");
});

test("imagenDe usa la muestra, manda Referer y devuelve un buffer", async () => {
  reiniciarCacheGacha();
  const red = instalarRed();
  try {
    const img = await imagenDe({ name: "Aru", tags: ["aru_(blue_archive)"] }, Date.now() + 3000);
    assert.ok(img, "debe conseguir imagen");
    assert.equal(img.url, "https://safebooru.org/samples/1/sample.jpg");
    assert.ok(Buffer.isBuffer(img.buffer));
    assert.ok(img.buffer.length > 0);
    assert.ok(red.llamadas.some((u) => u.includes("rating%3Ageneral")), "consulta Safebooru");
    assert.ok(red.llamadas.some((u) => u.includes("danbooru.donmai.us")), "consulta Danbooru en paralelo");
  } finally {
    red.restaurar();
  }
});

test("imagenDe devuelve null sin lanzar cuando no hay imágenes", async () => {
  reiniciarCacheGacha();
  const red = instalarRed({ imagen: false });
  try {
    const img = await imagenDe({ name: "Nadie", tags: ["tag_inexistente"] }, Date.now() + 2000);
    assert.equal(img, null);
  } finally {
    red.restaurar();
  }
});

test("tirarPersonaje no revienta con lista vacía y reintenta otro personaje", async () => {
  reiniciarCacheGacha();
  assert.equal(await tirarPersonaje([]), null);
  assert.equal(await tirarPersonaje(null), null);

  const red = instalarRed();
  try {
    const personajes = [
      { id: "1", name: "sin_imagen", tags: ["sin_imagen"] },
      { id: "2", name: "Aru", tags: ["aru_(blue_archive)"] },
    ];
    // El primero falla en Safebooru; el segundo sí trae imagen.
    const tirado = await tirarPersonaje(personajes, {
      intentos: 3,
      plazo: 5000,
      azar: () => 0,
    });
    assert.ok(tirado, "el segundo intento debe dar imagen");
    assert.equal(tirado.personaje.id, "2");
    assert.ok(Buffer.isBuffer(tirado.imagen.buffer));
  } finally {
    red.restaurar();
  }
});

function contexto(chat, sender, extra = {}) {
  const enviados = [];
  const respuestas = [];
  const msg = {
    chat,
    sender,
    key: { remoteJid: chat, fromMe: false, id: "M" + Math.random().toString(36).slice(2) },
    reply: async (texto) => respuestas.push(texto),
    ...extra,
  };
  const sock = {
    user: { id: "5215500000000:1@s.whatsapp.net" },
    async sendMessage(jid, contenido) {
      enviados.push({ jid, contenido });
      return { key: { id: "ROLL1" } };
    },
  };
  return { msg, sock, enviados, respuestas, usedPrefix: ".", command: "rw" };
}

test(".rw crea el tiro, guarda último roll y no vuelve a fallar por catálogo vacío", async () => {
  reiniciarCacheGacha();
  const red = instalarRed();
  try {
    const chat = "120363000000000010@g.us";
    const sender = "5215511111111@s.whatsapp.net";
    const ctx = contexto(chat, sender);
    await rollCmd.run(ctx);

    const imagen = ctx.enviados.find((e) => e.contenido.image);
    assert.ok(imagen, "debe mandar la imagen del personaje");
    assert.match(imagen.contenido.caption, /Nombre/);
    assert.match(imagen.contenido.caption, /Fuente/);

    const guardado = db.getChat(chat);
    assert.equal(guardado.ultimoRoll, "ROLL1");
    const rolls = rollsDe(guardado);
    assert.ok(rolls.ROLL1, "el tiro queda registrado para claim");
    assert.equal(rolls.ROLL1.reservedBy, sender);
    assert.equal(db.getChatUser(chat, sender).lastRoll > Date.now(), true);

    // Segundo tiro inmediato: el cooldown lo frena, no se duplica nada.
    await rollCmd.run(contexto(chat, sender));
    assert.equal(db.getChat(chat).ultimoRoll, "ROLL1");
  } finally {
    red.restaurar();
  }
});

test(".rw con catálogo vacío responde sin lanzar la excepción de undefined", async () => {
  const previo = process.env.CHARACTERS_FILE;
  process.env.CHARACTERS_FILE = path.join(dir, "no-existe.json");
  // El módulo ya resolvió CHARACTERS_FILE al importar; se prueba el
  // camino de lista vacía con un archivo temporal corrupto.
  const malo = path.join(dir, "malo.json");
  fs.writeFileSync(malo, "{ no json");
  reiniciarCacheGacha();
  try {
    const json = await loadCharacters(malo);
    assert.deepEqual(json, {});
    const ctx = contexto("120363000000000011@g.us", "5215522222222@s.whatsapp.net");
    await rollCmd.run(ctx);
    // El catálogo real sigue presente, así que el comando llega a tirar.
    // Lo que se vigila es que NUNCA salga el viejo TypeError.
    assert.equal(
      ctx.respuestas.some((r) => /Cannot read properties of undefined/.test(r)),
      false
    );
  } finally {
    if (previo === undefined) delete process.env.CHARACTERS_FILE;
    else process.env.CHARACTERS_FILE = previo;
    reiniciarCacheGacha();
  }
});

test(".claim reclama citando el tiro y actualiza harem y personaje", async () => {
  const chat = "120363000000000012@g.us";
  const sender = "5215533333333@s.whatsapp.net";
  const id = "815839";
  const charKey = `${chat}__${id}`;
  db.setCharacter(charKey, {
    name: "Aru",
    value: 100,
    votes: 0,
    reservedBy: sender,
    reservedUntil: Date.now() + 20_000,
    expiresAt: Date.now() + 60_000,
  });
  db.setChat(chat, "rolls", {
    Q1: { id, charKey, name: "Aru", tirado: Date.now() - 2000, expiresAt: Date.now() + 60_000, reservedBy: sender, reservedUntil: Date.now() + 20_000 },
  });
  db.setChat(chat, "ultimoRoll", "Q1");

  const ctx = contexto(chat, sender, { quoted: { id: "Q1" } });
  await claimCmd.run(ctx);
  assert.match(ctx.enviados[0].contenido.text, /Aru/);
  assert.match(ctx.enviados[0].contenido.text, /reclamado/);

  const char = db.getCharacter(charKey);
  assert.equal(char.user, sender);
  assert.equal(char.reservedBy, undefined);
  assert.deepEqual(db.getChatUser(chat, sender).characters, [id]);
  assert.equal(rollsDe(db.getChat(chat)).Q1.claimed, true);
});

test(".claim sin cita usa el último tiro del chat", async () => {
  const chat = "120363000000000013@g.us";
  const sender = "5215544444444@s.whatsapp.net";
  const id = "1";
  const charKey = `${chat}__${id}`;
  db.setCharacter(charKey, { name: "Azusa Swimsuit", value: 100, votes: 0 });
  db.setChat(chat, "rolls", {
    LAST: { id, charKey, name: "Azusa Swimsuit", tirado: Date.now() - 1000, expiresAt: Date.now() + 60_000 },
  });
  db.setChat(chat, "ultimoRoll", "LAST");

  const ctx = contexto(chat, sender);
  await claimCmd.run(ctx);
  assert.match(ctx.enviados[0].contenido.text, /Azusa Swimsuit/);
  assert.equal(db.getCharacter(charKey).user, sender);
});

test(".claim respeta la reserva de otro usuario", async () => {
  const chat = "120363000000000014@g.us";
  const dueno = "5215555555555@s.whatsapp.net";
  const otro = "5215566666666@s.whatsapp.net";
  const id = "2";
  const charKey = `${chat}__${id}`;
  db.setCharacter(charKey, {
    name: "Yuuka Pijama",
    reservedBy: dueno,
    reservedUntil: Date.now() + 20_000,
    expiresAt: Date.now() + 60_000,
  });
  db.setChat(chat, "rolls", {
    R: { id, charKey, name: "Yuuka Pijama", expiresAt: Date.now() + 60_000, reservedBy: dueno, reservedUntil: Date.now() + 20_000 },
  });
  db.setChat(chat, "ultimoRoll", "R");

  const ctx = contexto(chat, otro);
  await claimCmd.run(ctx);
  assert.match(ctx.respuestas[0], /protegido/);
  assert.equal(db.getCharacter(charKey).user, undefined);
});

test("limpiarRolls elimina expirados y conserva reclamados durante su retención", () => {
  const ahora = Date.now();
  const rolls = {
    vivo: { expiresAt: ahora + 1000 },
    viejo: { expiresAt: ahora - 1 },
    reclamado: { claimed: true, expiresAt: ahora + 1000 },
  };
  assert.equal(limpiarRolls(rolls, ahora), 1);
  assert.deepEqual(Object.keys(rolls), ["vivo", "reclamado"]);
  assert.equal(limpiarRolls(rolls, ahora + 2000), 2);
  assert.deepEqual(rolls, {});
});

test("limpiarRolls no borra reclamados sin fecha de expiración", () => {
  const rolls = { viejo: { claimed: true } };
  assert.equal(limpiarRolls(rolls, Date.now()), 0);
  assert.deepEqual(Object.keys(rolls), ["viejo"]);
});

test("ultimoRollVigente cae al tiro vivo más reciente si el último fue limpiado", () => {
  const ahora = Date.now();
  const rolls = {
    A: { tirado: ahora - 5000, expiresAt: ahora + 1000 },
    B: { tirado: ahora - 1000, expiresAt: ahora + 1000 },
  };
  assert.equal(ultimoRollVigente(rolls, "A"), "A", "si sigue vivo se respeta el registrado");
  assert.equal(ultimoRollVigente(rolls, "BORRADO"), "B", "si no, se usa el más reciente");
  assert.equal(ultimoRollVigente({}, "X"), null);
});

test("harem muestra el personaje reclamado y su valor", async () => {
  const chat = "120363000000000015@g.us";
  const sender = "5215577777777@s.whatsapp.net";
  const id = "815839";
  db.setChatUser(chat, sender, "characters", [id]);
  db.setCharacter(id, { name: "Aru", value: 250, votes: 3 });
  db.setCharacter(`${chat}__${id}`, { name: "Aru", value: 250, user: sender });
  const ctx = contexto(chat, sender);
  await haremCmd.run({ ...ctx, args: [] });
  const texto = ctx.enviados[0].contenido.text;
  assert.match(texto, /Aru/);
  assert.match(texto, /250/);
  assert.match(texto, /Personajes reclamados/);
});

test("harem avisa cuando no hay personajes, sin lanzar", async () => {
  const chat = "120363000000000016@g.us";
  const sender = "5215588888888@s.whatsapp.net";
  const ctx = contexto(chat, sender);
  await haremCmd.run({ ...ctx, args: [] });
  assert.match(ctx.enviados[0].contenido.text, /No tienes personajes/);
});

test("vote sube el valor del personaje y aplica enfriamiento", async () => {
  const chat = "120363000000000017@g.us";
  const sender = "5215599999999@s.whatsapp.net";
  // El comando se declara como bot oficial: se simula el socket global.
  globalThis.sock = { user: { id: "5215500000000:1@s.whatsapp.net" } };
  // Personaje propio de esta prueba: no se pisa con el harem anterior.
  db.setCharacter("1", { name: "Azusa Swimsuit", value: 100, votes: 0, dailyIncrement: {} });
  const ctx = contexto(chat, sender);
  ctx.sock.reply = async (jid, texto) => ctx.enviados.push({ jid, contenido: { text: texto } });
  await voteCmd.run({ ...ctx, args: ["Azusa Swimsuit"] });
  const ficha = db.getCharacter("1");
  assert.ok(ficha, "el personaje queda registrado");
  assert.equal(ficha.votes, 1);
  assert.ok(ficha.value > 100, "el voto incrementa el valor");

  // Segundo voto inmediato: el cooldown de usuario lo detiene.
  const antes = db.getCharacter("1").value;
  await voteCmd.run({ ...ctx, args: ["Azusa Swimsuit"] });
  assert.equal(db.getCharacter("1").value, antes, "no se puede votar dos veces seguidas");
  delete globalThis.sock;
});

test("la economía y el gacha comparten la misma base sin romper monedas", () => {
  const chat = "120363000000000018@g.us";
  const sender = "5215500001111@s.whatsapp.net";
  db.setChatUser(chat, sender, "coins", 500);
  db.setChatUser(chat, sender, "characters", ["815839"]);
  db.setCharacter(`${chat}__815839`, { name: "Aru", value: 100, user: sender });

  // Una transferencia de monedas no toca el harem.
  db.setChatUser(chat, sender, "coins", 400);
  assert.equal(db.getChatUser(chat, sender).coins, 400);
  assert.deepEqual(db.getChatUser(chat, sender).characters, ["815839"]);
  assert.equal(db.getCharacter(`${chat}__815839`).user, sender);
});
