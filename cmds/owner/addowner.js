/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
import { addOwner, ownerNumber } from "#lib/owners";
import { agregarCreador } from "../../src/lib/creadores.js";

export default {
  name: "addowner",
  aliases: ["agregarowner", "addcreador", "addcreator"],
  category: "owner",
  description: "Agrega un dueño para esta cuenta del bot",
  usage: ".addowner +código+número o @persona",
  ownerOnly: true,
  priority: true,
  async handler(sock, ctx) {
    const input = ctx.mentions?.[0] || ctx.replyMsg?.key?.participant || ctx.arg;
    const number = ownerNumber(input);
    if (!number) return "⚠️ Escribe el número completo con código de país o menciona a alguien cuyo número sea conocido. Ejemplo: .addowner +5215512345678";
    if (!addOwner(sock, number)) return "⚠️ No pude identificar la cuenta del bot; inténtalo cuando esté conectada.";
    agregarCreador(`${number}:${ctx.arg?.replace(/\d+/g, "").trim() || ""}`);
    return `👑 *Dueño agregado*\n\n> +${number} ahora tiene acceso completo a los comandos de dueño de este bot.\n> Agrégalos solo si confías en ellos.`;
  },
};
