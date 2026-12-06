/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
export function crearConfirmaciones({ ahora = Date.now, max = 500 } = {}) {
  const estados = new Map();
  const clave = key => key?.id && key?.remoteJid ? `${key.remoteJid}:${key.id}` : "";
  function entrada(key) {
    const id = clave(key);
    if (!id) return null;
    let item = estados.get(id);
    if (!item) {
      item = { created: ahora(), registered: false, status: null, updated: ahora() };
      estados.set(id, item);
      while (estados.size > max) estados.delete(estados.keys().next().value);
    }
    return item;
  }
  function enviado(key) {
    const item = entrada(key);
    if (item) item.registered = true;
  }
  function actualizar(updates) {
    for (const { key, update } of updates || []) {
      if (!key?.fromMe || !Number.isInteger(update?.status) || update.status < 0 || update.status > 5) continue;
      const item = entrada(key);
      if (!item) continue;
      if (update.status === 0 || item.status === null || (item.status !== 0 && update.status > item.status)) item.status = update.status;
      item.updated = ahora();
    }
  }
  function resumen() {
    const result = { registrados: 0, pendientes: 0, pendientesMasDe30s: 0, servidor: 0, entregados: 0, errores: 0 };
    for (const item of estados.values()) {
      if (!item.registered) continue;
      result.registrados++;
      if (item.status === 0) result.errores++;
      else if (item.status >= 3) result.entregados++;
      else if (item.status === 2) result.servidor++;
      else { result.pendientes++; if (ahora() - item.created >= 30000) result.pendientesMasDe30s++; }
    }
    return result;
  }
  return { enviado, actualizar, resumen };
}
