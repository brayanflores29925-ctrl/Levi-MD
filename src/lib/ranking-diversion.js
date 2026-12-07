/**
 * Levi-MD
 * https://github.com/brayanflores29925-ctrl/Levi-MD
 * Copyright (C) 2026 Roxi
 * SPDX-License-Identifier: AGPL-3.0-only
 *
 * ranking-diversion.js — Rankings sociales de mentira, sin base de datos
 *
 * Los rankings de bromistas, gays, lindos, cornudos... son un juego de
 * grupo: se mezclan los participantes y se les asigna un porcentaje. No
 * dicen nada real de nadie y no consultan perfiles.
 *
 * La semilla hace que el mismo grupo y el mismo comando den el mismo
 * resultado durante un día, en vez de cambiar en cada mensaje. Así el
 * ranking se puede discutir sin que el bot se contradiga al repetirlo.
 */

/** Hash FNV-1a de 32 bits: pequeño y suficiente para repartir puestos. */
export function semilla(texto = "") {
  let h = 0x811c9dc5;
  for (const ch of String(texto)) {
    h ^= ch.codePointAt(0);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Generador Mulberry32: reproducible, sin dependencias y suficiente para un juego. */
export function azarDesde(semillaInicial) {
  let a = semillaInicial >>> 0;
  return function siguiente() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * @param {string[]} participantes JIDs únicos del grupo.
 * @param {string} clave Identificador del ranking.
 * @param {number} [cantidad] Cuántos puestos devolver (por defecto 5).
 * @param {Date} [fecha] Día del ranking; permite congelarlo por jornada.
 */
export function rankingDelDia(participantes, clave, cantidad = 5, fecha = new Date()) {
  const lista = [...new Set((participantes || []).filter(Boolean).map(String))].sort();
  if (!lista.length) return [];
  const dia = fecha.toISOString().slice(0, 10);
  const rnd = azarDesde(semilla(`${clave}|${dia}|${lista.join(",")}`));
  const mezclados = [...lista];
  for (let i = mezclados.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [mezclados[i], mezclados[j]] = [mezclados[j], mezclados[i]];
  }
  const puestos = Math.max(1, Math.min(cantidad, mezclados.length));
  return mezclados.slice(0, puestos).map((jid, i) => ({
    jid,
    puesto: i + 1,
    // Porcentaje de juego: 1..100, nunca se presenta como medición real.
    porcentaje: 1 + Math.floor(rnd() * 100),
  }));
}

/** Porcentaje de broma para una sola persona mencionada. */
export function medicionDeBroma(jid, clave, fecha = new Date()) {
  const dia = fecha.toISOString().slice(0, 10);
  const rnd = azarDesde(semilla(`${clave}|${dia}|${String(jid)}`));
  return 1 + Math.floor(rnd() * 100);
}

export const RANKINGS = Object.freeze({
  rankbromistas: { titulo: "Top bromistas", emoji: "🤡", descripcion: "los que más se ríen del grupo" },
  rankgay: { titulo: "Top gays", emoji: "🏳️‍🌈", descripcion: "el medidor arcoíris del grupo" },
  ranklindo: { titulo: "Top lindos", emoji: "✨", descripcion: "las caras más lindas del grupo" },
  rankcornudos: { titulo: "Top cornudos", emoji: "🐮", descripcion: "el ranking más incómodo del grupo" },
  ranknazis: { titulo: "Top malos (estrictos)", emoji: "📏", descripcion: "los más estrictos e intensos con las reglas" },
  rankotaku: { titulo: "Top otakus", emoji: "⛩️", descripcion: "quién no se pierde ni un anime" },
  ranklesbianas: { titulo: "Top lesbianas", emoji: "🏳️‍🌈", descripcion: "el medidor del grupo" },
  rankinfieles: { titulo: "Top infieles", emoji: "💔", descripcion: "ranking de broma, no acusaciones" },
  rankfieles: { titulo: "Top fieles", emoji: "💞", descripcion: "los más leales del grupo" },
  ranktherian: { titulo: "Top therians", emoji: "🐾", descripcion: "los más conectados con su theriotype" },
});

export const MEDIDORES = Object.freeze({
  gay: { titulo: "medidor gay", emoji: "🏳️‍🌈" },
  feo: { titulo: "medidor de feos", emoji: "🪞" },
});

export default { semilla, azarDesde, rankingDelDia, medicionDeBroma, RANKINGS, MEDIDORES };
