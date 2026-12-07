/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
// ═══════════════════════════════════════════════════════════════════
//  metaCache.js — Caché acotada de metadatos de grupos
//  Módulo ligero e independiente para que no arrastre baileys/sqlite.
//  socket.js la llena; serialize.js la consulta para permisos de admin.
// ═══════════════════════════════════════════════════════════════════

import { liteLimits } from "../lib/lite-mode.js";

const groupMetaCache = new Map();

function limits() {
  const { metaCacheMax, metaCacheTtlMs } = liteLimits();
  return { max: metaCacheMax, ttl: metaCacheTtlMs };
}

const gcTimer = setInterval(() => {
  const n = Date.now();
  const { ttl } = limits();
  for (const [k, v] of groupMetaCache) {
    if (n - v.ts > ttl) groupMetaCache.delete(k);
  }
}, 300_000);
if (gcTimer.unref) gcTimer.unref();

export function getCachedMeta(jid) {
  if (!jid) return null;
  const c = groupMetaCache.get(jid);
  if (!c) return null;
  if (Date.now() - c.ts > limits().ttl) {
    groupMetaCache.delete(jid);
    return null;
  }
  return c.metadata;
}

export function setCachedMeta(jid, metadata) {
  if (!jid) return;
  const { max } = limits();
  if (groupMetaCache.has(jid)) groupMetaCache.delete(jid);
  groupMetaCache.set(jid, { metadata, ts: Date.now() });
  while (groupMetaCache.size > max) {
    groupMetaCache.delete(groupMetaCache.keys().next().value);
  }
}

export function deleteCachedMeta(jid) {
  groupMetaCache.delete(jid);
}

export function clearCachedMeta() {
  groupMetaCache.clear();
}

export default { getCachedMeta, setCachedMeta, deleteCachedMeta, clearCachedMeta };
