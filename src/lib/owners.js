/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
import { getDatabase } from "#db";
import { mxCanon, userPart, normalizeJid, esLid } from "./jid.js";
import { pnDeLid } from "./lid.js";

export function ownerNumber(value) {
  const raw = String(value || "").trim();
  if (esLid(raw)) return ownerNumber(pnDeLid(raw));
  if (raw.includes("@") && !raw.endsWith("@s.whatsapp.net")) return "";
  if (!raw.includes("@") && !/^[+\d\s().-]+$/.test(raw)) return "";
  const number = raw.includes("@") ? userPart(raw) : mxCanon(raw.replace(/[\s()+.-]/g, ""));
  return /^\d{8,15}$/.test(number) ? number : "";
}

function botKey(sock) {
  return ownerNumber(normalizeJid(sock?.user?.id));
}

export function extraOwners(sock) {
  const id = botKey(sock);
  if (!id) return [];
  const stored = getDatabase().settings.get("extra_owners_by_bot") || {};
  return Array.isArray(stored[id]) ? stored[id].map(ownerNumber).filter(Boolean) : [];
}

export function loadExtraOwners(sock) {
  const configured = ownerNumber(process.env.OWNER_NUMBER);
  globalThis.owner = [...new Set([...(configured ? [configured] : []), ...extraOwners(sock)])];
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
  settings.set("extra_owners_by_bot", { ...all, [id]: owners.filter(owner => owner !== number) });
  loadExtraOwners(sock);
  return true;
}
