/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
import { sendFicha, copiar } from "#lib/ui-kit";

export default {
  command: ["amigoinvisible", "amigosecreto", "amigo"],
  category: "navidad",
  description: "Sorteo de Amigo Invisible - MODO SEGURO con botones, sin spam por privado.",
  async run({ msg, sock, args, usedPrefix }) {
    if (!msg.isGroup) return msg.reply("Esto solo es en grupo.");
    let meta = await sock.groupMetadata(msg.chat).catch(() => null);
    let participantes = meta?.participants?.map(p => p.id) || [];
    let admins = meta?.participants?.filter(p => p.admin)?.map(p => p.id) || [];
    let soyAdmin = admins.includes(msg.sender);
    if (!soyAdmin) {
      return msg.reply(`🎄 AMIGO INVISIBLE\n\nSolo admins pueden sortear.`);
    }
    let accion = (args[0] || "").toLowerCase();
    if (accion === "cancelar" || accion === "cancel") {
      return msg.reply("❌ Sorteo de Amigo Invisible cancelado.");
    }
    if (accion === "confirmar" || accion === "confirm") {
      let lista = [...participantes];
      let parejas = [];
      let intentos = 0;
      do {
        let mezclados = [...lista].sort(() => Math.random() - 0.5);
        parejas = lista.map((de, i) => ({ de, para: mezclados[i] }));
        intentos++;
      } while (parejas.some(p => p.de === p.para) && intentos < 100);
      let textoLista = `🎄 AMIGO INVISIBLE - LISTA (SOLO PARA VOS, ADMIN)\nNo reenvíes esto al grupo, reparte a mano uno por uno.\n\n` + parejas.map((p, i) => `${i + 1}. @${p.de.split("@")[0]} ➡️ @${p.para.split("@")[0]}`).join("\n") + `\n\nRepartilo lento, no mandes muchos privados seguidos.`;
      try {
        await sock.sendMessage(msg.sender, { text: textoLista, mentions: parejas.flatMap(p => [p.de, p.para]) });
      } catch {}
      return msg.reply(`🎄 AMIGO INVISIBLE\n\nSorteo listo.\nTe mandé a VOS, admin, la lista completa por privado (1 solo mensaje).\n\nNO se mandó privado a cada participante para no banear el número.\nRepartilo vos a mano, despacio.`);
    }
    return sendFicha(sock, msg.chat, {
      titulo: `🎄 AMIGO INVISIBLE`,
      filas: [
        ["Participantes", `${participantes.length}`],
        ["Modo", "SEGURO - Sin spam"],
        ["Privados", "Solo 1 al admin"],
      ],
      nota: "¿Querés hacer el sorteo? Toca Confirmar. No se mandará privado a cada uno, solo te llegará a vos la lista.",
      botones: [
        copiar("✅ Confirmar Sorteo", `${usedPrefix}amigoinvisible confirmar`),
        copiar("❌ Cancelar", `${usedPrefix}amigoinvisible cancelar`),
      ],
      quoted: msg.full || msg,
    });
  },
};
