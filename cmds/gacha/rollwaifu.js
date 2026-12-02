/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 *
 * Integra el flujo de tirada de Ado bot (SergioOficial/ado-bot,
 * AGPL-3.0-only), adaptado a ginko-db y a la reserva de Levi.
 */
// ═══════════════════════════════════════════════════════════════════
//  .rw / .roll / .rollwaifu
//
//  Tira un personaje del catálogo y le busca una imagen con el
//  presupuesto único de gacha-shared. El mensaje queda registrado en
//  `chat.rolls` para `.claim` (citando o, si no, el último tiro) y en
//  `chat.ultimoRoll` para poder reclamar sin cita.
//
//  Tiempos: 60 s de vida, 20 s de reserva para quien tiró y 15 min
//  entre tiradas. Un doble toque no tira dos personajes.
// ═══════════════════════════════════════════════════════════════════
import db from "../../src/services/ginko-db.js";
import {
  flattenCharacters,
  getSeriesNameByCharacter,
  limpiarRolls,
  loadCharacters,
  rollsDe,
  tirarPersonaje,
} from "#lib/gacha-shared";

const VIVE = 60_000;
const RESERVA = 20_000;
const ESPERA = 15 * 60 * 1000;

const rollLocks = new Map();

function limpiarLocks() {
  const ahora = Date.now();
  for (const [userId, t] of rollLocks) {
    if (ahora - t > 30_000) rollLocks.delete(userId);
  }
}

// Se reexportan para compatibilidad con pruebas y tareas de limpieza.
export { limpiarRolls, rollsDe };

function restante(ms) {
  const total = Math.max(0, Math.ceil(Number(ms) / 1000));
  const min = Math.floor(total / 60);
  const seg = total % 60;
  return min ? `${min}m ${seg}s` : `${seg}s`;
}

// Precalentar el catálogo al cargar el comando.
loadCharacters().catch(() => {});

export default {
  command: ["rollwaifu", "rw", "roll"],
  category: "gacha",
  description: "Waifu o husbando aleatorio.",
  run: async ({ msg, sock, usedPrefix, command }) => {
    const userId = msg.sender;
    const chatId = msg.chat;
    limpiarLocks();

    const chat = db.getChat(chatId);
    if (chat?.adminonly || !chat?.gacha) {
      return msg.reply(
        `ꕥ Los comandos de *Gacha* están desactivados en este grupo.\n\nUn *administrador* puede activarlos con el comando:\n» *${usedPrefix}gacha on*`
      );
    }

    const ahora = Date.now();
    if (rollLocks.has(userId) && ahora - rollLocks.get(userId) < 15_000) return;

    db.setCreate("chat_users", [chatId, userId], "lastRoll", 0);
    const me = db.getChatUser(chatId, userId);
    if (me.lastRoll && ahora < me.lastRoll) {
      return msg.reply(
        `ꕥ Debes esperar *${restante(me.lastRoll - ahora)}* para usar *${usedPrefix + command}* de nuevo.`
      );
    }

    rollLocks.set(userId, ahora);
    try {
      await sock.sendMessage(chatId, { react: { text: "🎲", key: msg.key } });
    } catch {}

    try {
      const estructura = await loadCharacters();
      const personajes = flattenCharacters(estructura);
      if (!personajes.length) {
        return msg.reply(
          `ꕥ El catálogo de personajes está vacío o no se pudo leer.\n> Revisa *core/characters.json* o define CHARACTERS_FILE en el .env.`
        );
      }

      const tirado = await tirarPersonaje(personajes);
      if (!tirado) {
        try {
          await sock.sendMessage(chatId, { react: { text: "❌", key: msg.key } });
        } catch {}
        return msg.reply(
          `ꕥ Safebooru y Danbooru no devolvieron ninguna imagen esta vez.\n> Prueba otra vez en un momento.`
        );
      }

      const { personaje, imagen } = tirado;
      const id = String(personaje.id);
      const source =
        personaje.serie || getSeriesNameByCharacter(estructura, id) || "Desconocido";
      const charKey = chatId + "__" + id;

      // La ficha se respeta si ya existía: tirar otra vez no borra un
      // reclamo ni el valor que tenga en este chat.
      const globalChar = db.getCharacter(id) || {};
      const chatChar = db.getCharacter(charKey) || {};
      chatChar.name = String(personaje.name || chatChar.name || "Sin nombre");
      if (typeof chatChar.value !== "number") {
        chatChar.value =
          typeof globalChar.value === "number" ? globalChar.value : Number(personaje.value) || 100;
      }
      chatChar.votes = Number(chatChar.votes || globalChar.votes || 0);
      chatChar.reservedBy = userId;
      chatChar.reservedUntil = ahora + RESERVA;
      chatChar.expiresAt = ahora + VIVE;
      db.setCharacter(charKey, chatChar);

      const claimedBy = chatChar.user || null;
      const owner = claimedBy
        ? db.getUser(claimedBy)?.name || String(claimedBy).split("@")[0]
        : "desconocido";
      const caption =
        `❀ Nombre » *${chatChar.name}*\n` +
        `⚥ Género » *${personaje.gender || "Desconocido"}*\n` +
        `✰ Valor » *${Number(chatChar.value).toLocaleString()}*\n` +
        `♡ Estado » *${claimedBy ? `Reclamado por ${owner}` : "Libre"}*\n` +
        `❖ Fuente » *${source}*` +
        (claimedBy ? "" : `\n⏳ Tienes *${VIVE / 1000}s* para reclamarlo`) +
        "\u206c";

      const sent = await sock.sendMessage(
        chatId,
        { image: imagen.buffer, mimetype: imagen.tipo || "image/jpeg", caption },
        { quoted: msg }
      );

      const rolls = rollsDe(chat);
      limpiarRolls(rolls, ahora);
      if (sent?.key?.id) {
        rolls[sent.key.id] = {
          id,
          charKey,
          name: chatChar.name,
          tirado: ahora,
          expiresAt: chatChar.expiresAt,
          reservedBy: userId,
          reservedUntil: chatChar.reservedUntil,
        };
        // `.claim` sin cita usa el último tiro del chat.
        db.setChat(chatId, "ultimoRoll", sent.key.id);
      }
      db.setChat(chatId, "rolls", rolls);
      db.setChatUser(chatId, userId, "lastRoll", ahora + ESPERA);
      try {
        await sock.sendMessage(chatId, { react: { text: "✅", key: msg.key } });
      } catch {}
      return sent;
    } catch (e) {
      try {
        await sock.sendMessage(chatId, { react: { text: "❌", key: msg.key } });
      } catch {}
      return msg.reply(`> Ocurrió un error al ejecutar *${usedPrefix + command}*.\n> Error: *${e.message}*`);
    } finally {
      rollLocks.delete(userId);
    }
  },
};
