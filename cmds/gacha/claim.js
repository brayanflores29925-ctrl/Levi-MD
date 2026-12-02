/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 *
 * Integra el reclamo sin cita de Ado bot (SergioOficial/ado-bot,
 * AGPL-3.0-only), adaptado a ginko-db.
 */
import {
  limpiarRolls,
  loadCharacters,
  rollsDe,
  ultimoRollVigente,
} from "#lib/gacha-shared";
import { mismaPersona } from "#lib/lid";
import db from "../../src/services/ginko-db.js";
import { state } from "#lib/theme";

const ESPERA = 30 * 60 * 1000;

function getCharacterById(id, structure) {
  return Object.values(structure || {})
    .flatMap((s) => (Array.isArray(s?.characters) ? s.characters : []))
    .find((c) => String(c.id) === String(id));
}

function nombreDe(jid) {
  return db.getUser(jid)?.name || String(jid || "").split("@")[0];
}

export default {
  command: ["claim", "c", "reclamar"],
  category: "gacha",
  description: "Reclamar un personaje.",
  run: async ({ msg, sock, usedPrefix, command }) => {
    try {
      const chat = db.getChat(msg.chat);
      if (chat?.adminonly || !chat?.gacha) {
        return msg.reply(
          `ꕥ Los comandos de *Gacha* están desactivados en este grupo.\n\nUn *administrador* puede activarlos con el comando:\n» *${usedPrefix}gacha on*`
        );
      }
      db.setCreate("chat_users", [msg.chat, msg.sender], "lastClaim", 0);
      const me = db.getChatUser(msg.chat, msg.sender);
      const now = Date.now();
      if (me.lastClaim && now < me.lastClaim) {
        const remaining = Math.ceil((me.lastClaim - now) / 1000);
        const minutes = Math.floor(remaining / 60);
        const seconds = remaining % 60;
        let timeText = "";
        if (minutes > 0) timeText += `${minutes} minuto${minutes !== 1 ? "s" : ""} `;
        if (seconds > 0 || timeText === "") timeText += `${seconds} segundo${seconds !== 1 ? "s" : ""}`;
        return msg.reply(`ꕥ Debes esperar *${timeText.trim()}* para usar *${command}* de nuevo.`);
      }

      const rolls = rollsDe(chat);
      limpiarRolls(rolls, now);

      // Se puede reclamar citando el tiro o, si no, tomando el último
      // personaje que salió en el chat (también sirve desde un botón).
      const quotedId = msg.quoted?.id;
      const msgId =
        (quotedId && rolls[quotedId] ? quotedId : null) ||
        ultimoRollVigente(rolls, chat.ultimoRoll);
      const rollData = msgId ? rolls[msgId] : null;
      if (!rollData) {
        return msg.reply(
          `❀ No hay ningún personaje esperando.\n> Tira uno con *${usedPrefix}rw* y reclámalo citando la imagen o con *${usedPrefix}claim*.`
        );
      }

      const id = String(rollData.id);
      const charKey = rollData.charKey || msg.chat + "__" + id;
      const structure = await loadCharacters();
      const sourceData = getCharacterById(id, structure);
      if (!sourceData) {
        delete rolls[msgId];
        db.setChat(msg.chat, "rolls", rolls);
        return msg.reply("ꕥ Personaje no encontrado en characters.json");
      }

      db.setCreate("characters", charKey, "name", sourceData.name);
      let character = db.getCharacter(charKey);
      if (!character) {
        character = { name: sourceData.name, value: Number(sourceData.value) || 0, votes: 0 };
      }
      character.name = character.name || sourceData.name;

      if (
        character.reservedBy &&
        !mismaPersona(character.reservedBy, msg.sender) &&
        now < character.reservedUntil
      ) {
        const reserverName = nombreDe(character.reservedBy);
        const remaining = ((character.reservedUntil - now) / 1000).toFixed(1);
        return msg.reply(`ꕥ Este personaje está protegido por *${reserverName}* durante *${remaining}s.*`);
      }
      if (
        rollData.expiresAt &&
        now > rollData.expiresAt &&
        !character.user &&
        !(character.reservedBy && now < character.reservedUntil)
      ) {
        delete rolls[msgId];
        db.setChat(msg.chat, "rolls", rolls);
        const expiredTime = ((now - rollData.expiresAt) / 1000).toFixed(1);
        return msg.reply(`ꕥ El personaje ha expirado » ${expiredTime}s.`);
      }
      if (character.user) {
        return msg.reply(
          `ꕥ El personaje *${character.name}* ya ha sido reclamado por *${nombreDe(character.user)}*`
        );
      }

      character.user = msg.sender;
      character.claimedAt = now;
      delete character.reservedBy;
      delete character.reservedUntil;
      db.setCharacter(charKey, character);

      const personajes = Array.isArray(me.characters) ? me.characters : [];
      if (!personajes.includes(id)) personajes.push(id);
      db.setChatUser(msg.chat, msg.sender, "characters", personajes);
      db.setChatUser(msg.chat, msg.sender, "lastClaim", now + ESPERA);

      // Se marca como reclamado (no se borra aún): si otro lo cita se le
      // puede decir de quién es en vez de «no hay ningún personaje».
      rolls[msgId].claimed = true;
      rolls[msgId].expiresAt = now + 5 * 60 * 1000;
      db.setChat(msg.chat, "rolls", rolls);

      db.setCreate("users", msg.sender, "claimMessage", "");
      const custom = db.getUser(msg.sender)?.claimMessage;
      const displayName = db.getUser(msg.sender)?.name || msg.sender.split("@")[0];
      const inicio = rollData.tirado || (rollData.expiresAt ? rollData.expiresAt - 60000 : now);
      const duration = ((now - inicio) / 1000).toFixed(1);
      const finalMessage = custom
        ? custom.replace(/€user/g, `*${displayName}*`).replace(/€character/g, `*${character.name}*`)
        : `*${character.name}* ha sido reclamado por *${displayName}*`;
      return sock.sendMessage(msg.chat, { text: `❀ ${finalMessage} (${duration}s)` }, { quoted: msg });
    } catch (e) {
      return msg.reply(state("error", { detail: e.message }));
    }
  },
};
