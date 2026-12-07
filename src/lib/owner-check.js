/**
 * Levi-MD - base Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
// ═══════════════════════════════════════════════════════════════════
//  owner-check.js — Un solo candado para reconocer al dueño
//
//  Antes cada comando comparaba a mano:
//      [...].includes(msg.sender)
//  y eso falla por tres motivos que WhatsApp cambió:
//
//    1. @lid. Muchas cuentas ya no llegan como 5049593…@s.whatsapp.net,
//       llegan como 12345678901234@lid (un id interno). El string no
//       coincide nunca y el dueño queda fuera de su propio bot.
//    2. Sufijo de dispositivo: 5049593…:12@s.whatsapp.net. La sesión
//       vinculada añade ":12" y vuelve a romper la comparación.
//    3. Formato mexicano: 52 + 1 + número. Si el .env trae la forma
//       corta y el JID la larga (o al revés), no coinciden.
//
//  Aquí se comparan DÍGITOS, se aceptan todas las fuentes configuradas
//  (.env, data/creadores.json, extra_owners, g_settings, global.owner,
//  cuenta vinculada) y cualquier número pegado (senderPn/participantPn/
//  remoteJidAlt/participantAlt) o pareja @lid aprendida.
// ═══════════════════════════════════════════════════════════════════

import { numerosDeCreadores } from "./creadores.js";
import * as lid from "./lid.js";

/** "50495939120:12@s.whatsapp.net" → "50495939120" (solo dígitos, sin device ni dominio) */
export function soloDigitos(valor = "") {
  return String(valor || "")
    .split("@")[0]
    .split(":")[0]
    .replace(/\D/g, "");
}

/** ¿El id es un LID (el id interno nuevo de WhatsApp)? */
export function esLid(valor = "") {
  return /@(hosted\.)?lid$/i.test(String(valor || ""));
}

/**
 * Formas equivalentes de un número. WhatsApp México conserva el formato
 * viejo 52+1+número en los JID; aceptamos las dos.
 */
export function variantes(digitos = "") {
  const d = soloDigitos(digitos);
  if (!d) return [];
  const salida = new Set([d]);
  if (d.startsWith("521") && d.length === 13) salida.add("52" + d.slice(3));
  if (d.startsWith("52") && d.length === 12) salida.add("521" + d.slice(2));
  return [...salida];
}

/** ¿Los dos ids son la misma persona? (número, LID o número pegado) */
export function mismoUsuario(a = "", b = "") {
  if (!a || !b) return false;
  if (esLid(a) || esLid(b)) {
    return lid.mismaPersona(String(a), String(b));
  }
  const da = soloDigitos(a);
  const db = soloDigitos(b);
  if (!da || !db) return false;
  const va = variantes(da);
  const vb = variantes(db);
  return va.some((n) => vb.includes(n));
}

/** Todos los ids de dueño conocidos: config, global, env, creadores y el propio bot. */
export function idsDelOwner({ sock = null, config = null, extra = [] } = {}) {
  const ids = [];
  const push = (v) => {
    if (Array.isArray(v)) return v.forEach(push);
    if (typeof v === "number" && Number.isFinite(v)) {
      ids.push(String(v));
      return;
    }
    if (typeof v === "string" && v.trim()) ids.push(v.trim());
  };

  push(config?.owner);
  push(config?.ownerJid);
  push(config?.owner_jid);
  push(globalThis.owner);
  push(extra);
  push(process.env.OWNERS ? process.env.OWNERS.split(",") : []);
  push(process.env.CREATORS ? process.env.CREATORS.split(",") : []);
  push(process.env.OWNER_NUMBER);
  // Los añadidos con .addowner (data/creadores.json) y CREATORS/OWNERS
  // tienen los mismos permisos que OWNER_NUMBER.
  try {
    push(numerosDeCreadores());
  } catch {}
  // El número y LID del propio bot: si escribe la cuenta vinculada, es dueño.
  if (sock?.user?.id) push(sock.user.id);
  if (sock?.user?.lid) push(sock.user.lid);

  const vistos = new Set();
  return ids.filter((id) => {
    const k = esLid(id) ? id.split(":")[0].toLowerCase() : soloDigitos(id) || id;
    if (!k || vistos.has(k)) return false;
    vistos.add(k);
    return true;
  });
}

/**
 * ¿Quien escribe es el dueño?
 *
 * @param {object}  opts
 * @param {object}  [opts.msg]      mensaje serializado o crudo (msg.sender / msg.key)
 * @param {object}  [opts.sock]     socket de Baileys
 * @param {object}  [opts.config]   settings del bot (config.owner)
 * @param {string}  [opts.senderId] id del remitente si no viene en msg
 * @param {Array}   [opts.extra]    ids adicionales de confianza
 * @returns {{ok: boolean, motivo: string, sender: string, owners: string[]}}
 */
export function esElOwner({ msg = null, sock = null, config = null, senderId = "", extra = [] } = {}) {
  const key = msg?.key || msg?.full?.key || {};
  const crudo =
    senderId ||
    msg?.sender ||
    msg?.senderId ||
    key.participant ||
    key.remoteJid ||
    "";

  const owners = idsDelOwner({ sock, config, extra });

  // Si el mensaje salió de la propia cuenta vinculada, es el dueño.
  if (key.fromMe && (sock?.user?.id || sock?.user?.lid)) {
    return { ok: true, motivo: "mensaje de la cuenta vinculada (fromMe)", sender: crudo || sock.user.id || "", owners };
  }

  // Todos los candidatos de número real o LID adjuntos por Baileys 6.x / 7.x.
  const candidatos = [
    crudo,
    msg?.senderPn,
    msg?.senderLid,
    key.senderPn,
    key.participantPn,
    key.remoteJidAlt,
    key.participantAlt,
  ].filter(Boolean);

  if (!candidatos.length) return { ok: false, motivo: "sin remitente", sender: "", owners };

  if (!owners.length) {
    return {
      ok: false,
      motivo: esLid(crudo)
        ? "llegó como @lid y OWNER_NUMBER está vacío en el .env"
        : "OWNER_NUMBER vacío en el .env",
      sender: crudo,
      owners,
    };
  }

  for (const cand of candidatos) {
    const candEsLid = esLid(cand);
    for (const owner of owners) {
      if (!candEsLid && !esLid(owner) && soloDigitos(owner) && mismoUsuario(cand, owner)) {
        const motivo = cand === crudo ? "número coincide" : "número pegado (senderPn/Alt) coincide";
        return { ok: true, motivo, sender: crudo, owners };
      }
      if (candEsLid && esLid(owner) && cand.split(":")[0] === owner.split(":")[0]) {
        return { ok: true, motivo: "LID coincide", sender: crudo, owners };
      }
      if (candEsLid && soloDigitos(owner) && lid.mismaPersona(cand, soloDigitos(owner) + "@s.whatsapp.net")) {
        return { ok: true, motivo: "pareja @lid aprendida coincide", sender: crudo, owners };
      }
      if (!candEsLid && esLid(owner) && lid.mismaPersona(soloDigitos(cand) + "@s.whatsapp.net", owner)) {
        return { ok: true, motivo: "pareja teléfono↔@lid coincide", sender: crudo, owners };
      }
    }
  }

  return {
    ok: false,
    motivo: esLid(crudo)
      ? "llegó como @lid sin pareja aprendida con el owner"
      : "el número no está en la lista de dueños",
    sender: crudo,
    owners,
  };
}

/** Atajo para los comandos: sólo el sí/no. */
export function esOwner(opts = {}) {
  return esElOwner(opts).ok;
}

export default { esElOwner, esOwner, soloDigitos, mismoUsuario, idsDelOwner, variantes, esLid };
