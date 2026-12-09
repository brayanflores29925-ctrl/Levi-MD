/**
 * Levi-MD
 * https://github.com/brayanflores29925-ctrl/Levi-MD
 * Copyright (C) 2026 Roxi
 * SPDX-License-Identifier: AGPL-3.0-only
 *
 * rankings.js — Diversión de grupo: medidores y rankings.
 *
 * Nada de esto consulta gustos, orientación ni relaciones reales. Se
 * eligen participantes del grupo con una semilla diaria y se muestra un
 * porcentaje de juego. El texto lo deja claro para que no se confunda
 * con una acusación o una medición de verdad.
 */

import { resolveParticipantJid } from "#serialize";
import { mismaPersona } from "#lib/lid";
import { boxData, footer } from "#lib/theme";
import { RANKINGS, MEDIDORES, medicionDeBroma, rankingDelDia } from "#lib/ranking-diversion";

const COMANDOS_RANKING = Object.keys(RANKINGS);
const COMANDOS_MEDIDOR = Object.keys(MEDIDORES);

/** Participantes del grupo sin duplicar LID/teléfono. */
function participantesDe(participants = [], sock = null) {
  const vistos = [];
  for (const p of participants || []) {
    const jid = resolveParticipantJid(p, sock) || p?.id || p?.jid || "";
    if (!jid) continue;
    if (vistos.some((v) => mismaPersona(v, jid))) continue;
    vistos.push(jid);
  }
  return vistos;
}

function mencionDe(msg) {
  return msg?.mentionedJid?.[0] || msg?.quoted?.sender || "";
}

function textoMenciones(jid) {
  return `@${String(jid).split("@")[0].split(":")[0]}`;
}

export default {
  command: [...COMANDOS_RANKING, ...COMANDOS_MEDIDOR],
  category: "anime",
  description: "Rankings de broma y medidores para animar el grupo.",
  groupOnly: true,

  run: async ({ msg, sock, participants, command }) => {
    if (MEDIDORES[command]) {
      const objetivo = mencionDe(msg);
      if (!objetivo) {
        return msg.reply(`《✧》 Menciona a alguien para usar el *${MEDIDORES[command].titulo}*.`);
      }
      const porcentaje = medicionDeBroma(objetivo, command);
      const texto = boxData(`${MEDIDORES[command].emoji} ${MEDIDORES[command].titulo}`, [
        ["Persona", textoMenciones(objetivo)],
        ["Resultado", `${porcentaje}%`],
        ["Aviso", "Es un juego; no mide nada real."],
      ]);
      return msg.reply(`${texto}\n${footer()}`, { mentions: [objetivo] });
    }

    const config = RANKINGS[command];
    if (!config) return null;

    const lista = participantesDe(participants, sock).filter((jid) => !mismaPersona(jid, msg.sender));
    if (!lista.length) {
      return msg.reply("《✧》 Todavía no tengo participantes suficientes para armar el ranking.");
    }

    const top = rankingDelDia(lista, command, 5);
    const filas = top.map((r) => `${r.puesto}. ${textoMenciones(r.jid)} › *${r.porcentaje}%*`);
    const texto = boxData(`${config.emoji} ${config.titulo}`, [
      ["Sobre", config.descripcion],
      ...filas,
      ["Aviso", "Juego del grupo; no son datos reales."],
    ]);
    return msg.reply(`${texto}\n${footer()}`, { mentions: top.map((r) => r.jid) });
  },
};
