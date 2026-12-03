/** Levi-MD • SPDX-License-Identifier: AGPL-3.0-only */
// Ventana móvil por usuario y grupo; se mantiene solo en memoria.
const ventanas = new Map();
const MAX_ENTRADAS = 10000;
export function limpiarLimiteGrupo(chatId) {
  for (const [key, value] of ventanas) if (value.chatId === chatId) ventanas.delete(key);
}
export function consumirLimite(chatId, userId, max, minutos, ahora = Date.now()) {
  const duracion = minutos * 60000;
  const key = JSON.stringify([chatId, userId]);
  const entry = ventanas.get(key);
  const times = (entry?.times || []).filter(t => ahora - t < duracion);
  if (times.length >= max) {
    ventanas.set(key, { chatId, times });
    return { permitido: false, espera: Math.max(1, Math.ceil((times[0] + duracion - ahora) / 1000)) };
  }
  times.push(ahora);
  ventanas.delete(key);
  ventanas.set(key, { chatId, times });
  if (ventanas.size > MAX_ENTRADAS) ventanas.delete(ventanas.keys().next().value);
  return { permitido: true, espera: 0 };
}
