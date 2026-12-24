/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
import { getPlanGrupo, fmtFecha } from "./alquiler-lib.js";
export default {
  name: "verplan", aliases: ["miplan","plan"],
  category: "planes", description: "Ver plan activo del grupo",
  async handler(sock, ctx){
    const r = getPlanGrupo(ctx.chatId);
    if(r.estado === 'sin_plan') return "❌ Este grupo no tiene ningún plan activo.\nEscribe .alquilar para ver precios.";
    if(r.estado === 'vencido') return `⏰ Tu plan *${r.info.plan}* ya VENCIO el ${fmtFecha(r.info.venceMs)}.\nPara renovar escribí .alquilar y contactá al dueño: wa.me/50494874330`;
    const dias = Math.ceil((r.info.venceMs - Date.now())/ (24*60*60*1000));
    return `📋 Tu plan: *${r.info.plan}*\n💵 Precio: $${r.info.precioUSD.toFixed(2)} USD\n📅 Vence: ${fmtFecha(r.info.venceMs)}\n⏳ Quedan: ${dias} día(s)`;
  }
};
