/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
import { PLANES, cargar, guardar, fmtFecha } from "./alquiler-lib.js";
export default {
  name: "activarplan",
  category: "planes", description: "Activar plan en un grupo (solo dueño)",
  async handler(sock, ctx){
    const isOwner = ctx.isOwner || ctx.isCreator || false;
    if(!isOwner) return "❌ Solo el dueño puede activar planes.";
    const num = parseInt((ctx.arg||"").trim());
    if(!num || num < 1 || num > PLANES.length) return "❌ Uso: .activarplan [1 al 14]\nEjemplo: .activarplan 3\nTenés que ponerlo DENTRO del grupo del cliente.";
    const plan = PLANES[num-1];
    const chatId = ctx.chatId;
    if(!chatId.endsWith("@g.us")) return "❌ Este comando solo se usa dentro del grupo que vas a activar, no en privado.";
    const ahora = Date.now();
    const venceMs = ahora + plan.dias * 24*60*60*1000;
    const d = cargar();
    d[chatId] = { plan: plan.nombre, dias: plan.dias, precioUSD: plan.precioUSD, activadoMs: ahora, venceMs, activado: fmtFecha(ahora), vence: fmtFecha(venceMs), grupo: chatId };
    guardar(d);
    return `✅ Plan *${plan.nombre}* activado en este grupo.\n💵 Pagado: $${plan.precioUSD.toFixed(2)} USD\n📅 Vence: ${fmtFecha(venceMs)}\n\nEl cliente puede verlo con .verplan`;
  }
};
