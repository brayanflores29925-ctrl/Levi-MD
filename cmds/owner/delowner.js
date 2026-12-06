/**
 * Levi-MD - base Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
// ═══════════════════════════════════════════════════════════════════
//  delowner.js — Quitar a alguien añadido con .addowner
//
//  Solo borra lo que está en data/creadores.json. El dueño del .env
//  (OWNER_NUMBER) y los CREATORS del .env NO se pueden quitar desde el
//  chat: si se pudiera, un error de tecleo dejaría el bot sin dueño y
//  habría que entrar por consola. Para esos, se edita el .env.
// ═══════════════════════════════════════════════════════════════════

import { removeOwner, ownerNumber } from "#lib/owners";

export default {
  name: "delowner",
  aliases: ["delcreador", "quitarowner", "delcreator"],
  category: "owner",
  description: "Quita un dueño adicional de esta cuenta",
  ownerOnly: true,
  async handler(sock, ctx) {
    const number = ownerNumber(ctx.mentions?.[0] || ctx.replyMsg?.key?.participant || ctx.arg);
    if (!number) return "Indica el número completo del dueño adicional.";
    if (!removeOwner(sock, number)) return "No se pudo quitar: verifica que sea un dueño adicional y no el dueño principal.";
    return `Dueño adicional eliminado: +${number}.`;
  },
};
