/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
import fs from "node:fs";
import path from "node:path";
export const RUTA = path.join(process.cwd(), "data/alquileres.json");
export const PLANES = [
  { dias: 10, precioUSD: 0.20, nombre: '10 Días' },
  { dias: 20, precioUSD: 0.40, nombre: '20 Días' },
  { dias: 30, precioUSD: 0.80, nombre: '30 Días (1 Mes)' },
  { dias: 60, precioUSD: 1.20, nombre: '2 Meses' },
  { dias: 90, precioUSD: 1.60, nombre: '3 Meses' },
  { dias: 120, precioUSD: 2.00, nombre: '4 Meses' },
  { dias: 150, precioUSD: 2.40, nombre: '5 Meses' },
  { dias: 180, precioUSD: 2.80, nombre: '6 Meses' },
  { dias: 210, precioUSD: 3.20, nombre: '7 Meses' },
  { dias: 240, precioUSD: 3.60, nombre: '8 Meses' },
  { dias: 270, precioUSD: 4.00, nombre: '9 Meses' },
  { dias: 300, precioUSD: 4.40, nombre: '10 Meses' },
  { dias: 330, precioUSD: 4.80, nombre: '11 Meses' },
  { dias: 365, precioUSD: 8.00, nombre: 'Plan Especial (1 Año)' }
];
export function cargar(){
  try{ if(!fs.existsSync(RUTA)) return {}; return JSON.parse(fs.readFileSync(RUTA,'utf8')); }catch{ return {}; }
}
export function guardar(d){ fs.mkdirSync(path.dirname(RUTA),{recursive:true}); fs.writeFileSync(RUTA, JSON.stringify(d,null,2)); }
export function fmtFecha(ms){
  return new Date(ms).toLocaleString('es-HN',{timeZone:'America/Tegucigalpa', day:'2-digit', month:'2-digit', year:'numeric', hour:'2-digit', minute:'2-digit', hour12:true});
}
export function menuAlquiler(){
  let t = `╭━━〔 💎 𝐀𝐋𝐐𝐔𝐈𝐋𝐄𝐑 𝐃𝐄 𝐁𝐎𝐓 〕━━╮\n\n`;
  PLANES.forEach((p,i)=>{ t += `┃ ◈ ${i+1}. ${p.nombre}\n┃    💵 $${p.precioUSD.toFixed(2)} USD\n`; });
  t += `\n╰━━━━━━━━━━━━━━━━━━━━╯\n💵 *Pago únicamente en Dólares (USD)*\n📌 Para alquilar contacta al dueño:\n📱 wa.me/50494874330\n⚠️ Solo el dueño activa los planes.`;
  return t;
}
export function getPlanGrupo(chatId){
  const d = cargar();
  const info = d[chatId];
  if(!info) return { estado:'sin_plan' };
  if(Date.now() > info.venceMs){ delete d[chatId]; guardar(d); return { estado:'vencido', info }; }
  return { estado:'activo', info };
}
