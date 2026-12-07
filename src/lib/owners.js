/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
import { getDatabase } from "#db";
import { mxCanon, userPart, normalizeJid, esLid } from "./jid.js";
import { pnDeLid } from "./lid.js";
import { numerosDeCreadores } from "./creadores.js";

export function ownerNumber(value) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  if (esLid(raw)) return ownerNumber(pnDeLid(raw));
  if (raw.includes("@") && !raw.endsWith("@s.whatsapp.net")) return "";
  if (!raw.includes("@") && !/^[+\d\s().-]+$/.test(raw)) return "";
  const number = raw.includes("@") ? userPart(raw) : mxCanon(raw.replace(/[\s()+.-]/g, ""));
  return /^\d{8,15}$/.test(number) ? number : "";
}

function expandVariants(num) {
  const clean = String(num || "").replace(/\D/g, "");
  if (!/^\d{8,15}$/.test(clean)) return [];
  const out = [clean];
  if (clean.startsWith("521") && clean.length === 13) out.push("52" + clean.slice(3));
  else if (clean.startsWith("52") && clean.length === 12) out.push("521" + clean.slice(2));
  return out;
}

function botKey(sock) {
  return ownerNumber(normalizeJid(sock?.user?.id));
}

export function extraOwners(sock) {
  const id = botKey(sock);
  if (!id) return [];
  try {
    const stored = getDatabase().settings.get("extra_owners_by_bot") || {};
    return Array.isArray(stored[id]) ? stored[id].map(ownerNumber).filter(Boolean) : [];
  } catch {
    return [];
  }
}

/**
 * Reconstruye `globalThis.owner` combinando TODAS las fuentes sin perder
 * CREATORS, OWNERS, data/creadores.json, owner_jid guardado ni variantes MX.
 */
export function loadExtraOwners(sock) {
  const set = new Set();
  const push = (val) => {
    const n = ownerNumber(val);
    if (!n) return;
    for (const v of expandVariants(n)) set.add(v);
  };

  push(process.env.OWNER_NUMBER);
  try {
    for (const c of numerosDeCreadores()) push(c);
  } catch {}
  try {
    const saved = getDatabase().settings.get("owner_jid");
    if (saved) push(saved);
  } catch {}
  try {
    const id = normalizeJid(sock?.user?.id || "");
    if (id) {
      const row = getDatabase().db.prepare("SELECT owner FROM g_settings WHERE id = ?").get(id);
      if (row?.owner) push(row.owner);
    }
  } catch {}
  for (const ex of extraOwners(sock)) push(ex);

  globalThis.owner = [...set];
  return globalThis.owner;
}

export function addOwner(sock, value) {
  const id = botKey(sock);
  const number = ownerNumber(value);
  if (!id || !number) return false;
  const settings = getDatabase().settings;
  const all = settings.get("extra_owners_by_bot") || {};
  const owners = Array.isArray(all[id]) ? all[id].map(ownerNumber).filter(Boolean) : [];
  if (!owners.includes(number)) owners.push(number);
  settings.set("extra_owners_by_bot", { ...all, [id]: owners });
  loadExtraOwners(sock);
  return true;
}

export function removeOwner(sock, value) {
  const id = botKey(sock);
  const number = ownerNumber(value);
  if (!id || !number || number === ownerNumber(process.env.OWNER_NUMBER)) return false;
  const settings = getDatabase().settings;
  const all = settings.get("extra_owners_by_bot") || {};
  const owners = Array.isArray(all[id]) ? all[id].map(ownerNumber).filter(Boolean) : [];
  if (!owners.includes(number)) return false;
  settings.set("extra_owners_by_bot", { ...all, [id]: owners.filter((owner) => owner !== number) });
  loadExtraOwners(sock);
  return true;
}
