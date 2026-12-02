/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
import db from "../../src/services/ginko-db.js";
import { state } from "#lib/theme";
import {
  flattenCharacters,
  getSeriesNameByCharacter,
  imagenDe,
  loadCharacters,
} from "#lib/gacha-shared";

export default {
  command: ["charimage", "waifuimage", "cimage", "wimage"],
  category: "gacha",
  description: "Ver una imagen aleatoria de un personaje.",
  run: async ({ msg, sock, args, usedPrefix, command }) => {
    try {
      const chat = db.getChat(msg.chat);
      if (chat?.adminonly || !chat?.gacha) {
        return msg.reply(
          `ꕥ Los comandos de *Gacha* están desactivados en este grupo.\n\nUn *administrador* puede activarlos con el comando:\n» *${usedPrefix}gacha on*`
        );
      }
      if (!args.length) {
        return msg.reply(
          `❀ Por favor, proporciona el nombre de un personaje.\n> Ejemplo » *${usedPrefix + command} Rem*`
        );
      }
      const dbChars = await loadCharacters();
      const allCharacters = flattenCharacters(dbChars);
      if (!allCharacters.length) {
        return msg.reply("ꕥ El catálogo de personajes no está disponible.");
      }
      const nameQuery = args.join(" ").toLowerCase().trim();
      const character =
        allCharacters.find((c) => String(c.name).toLowerCase() === nameQuery) ||
        allCharacters.find(
          (c) =>
            String(c.name).toLowerCase().includes(nameQuery) ||
            (Array.isArray(c.tags) && c.tags.some((tag) => tag.toLowerCase().includes(nameQuery)))
        ) ||
        allCharacters.find((c) =>
          nameQuery
            .split(" ")
            .some(
              (q) =>
                String(c.name).toLowerCase().includes(q) ||
                (Array.isArray(c.tags) && c.tags.some((tag) => tag.toLowerCase().includes(q)))
            )
        );
      if (!character) {
        return msg.reply(`ꕥ No se encontró el personaje *${nameQuery}*.`);
      }
      const tag = Array.isArray(character.tags) ? character.tags[0] : null;
      if (!tag) {
        return msg.reply(`ꕥ El personaje *${character.name}* no tiene un tag válido para buscar imágenes.`);
      }

      const imagen = await imagenDe(character);
      if (!imagen) {
        return msg.reply(`ꕥ No se encontraron imágenes para *${character.name}* con el tag *${tag}*.`);
      }
      const source = getSeriesNameByCharacter(dbChars, character.id);
      const caption =
        `❀ Nombre » *${character.name}*\n` +
        `⚥ Género » *${character.gender || "Desconocido"}*\n` +
        `❖ Fuente » *${source}*\u206c`;
      return sock.sendMessage(
        msg.chat,
        { image: imagen.buffer, mimetype: imagen.tipo || "image/jpeg", caption },
        { quoted: msg }
      );
    } catch (e) {
      return msg.reply(state("error", { detail: e.message }));
    }
  },
};
