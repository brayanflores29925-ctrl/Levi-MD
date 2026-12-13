/** Levi-MD • SPDX-License-Identifier: AGPL-3.0-only */
import db from '../../src/services/ginko-db.js';
import { botJid } from '#serialize';
import { mismaPersona } from '#lib/lid';

const ZONAS_HORARIO = [
  { pais: 'Perú (Lima)', tz: 'America/Lima' },
  { pais: 'Honduras (Tegucigalpa)', tz: 'America/Tegucigalpa' },
  { pais: 'México (CDMX)', tz: 'America/Mexico_City' },
  { pais: 'Colombia (Bogotá)', tz: 'America/Bogota' },
  { pais: 'Ecuador (Quito)', tz: 'America/Guayaquil' },
  { pais: 'Bolivia (La Paz)', tz: 'America/La_Paz' },
  { pais: 'Argentina (Buenos Aires)', tz: 'America/Argentina/Buenos_Aires' },
  { pais: 'Chile (Santiago)', tz: 'America/Santiago' },
  { pais: 'España (Madrid)', tz: 'Europe/Madrid' },
];

const PAIS_TZ = {
  honduras: 'America/Tegucigalpa', peru: 'America/Lima', mexico: 'America/Mexico_City',
  colombia: 'America/Bogota', ecuador: 'America/Guayaquil', bolivia: 'America/La_Paz',
  argentina: 'America/Argentina/Buenos_Aires', chile: 'America/Santiago',
  espana: 'Europe/Madrid', venezuela: 'America/Caracas', guatemala: 'America/Guatemala',
  elsalvador: 'America/El_Salvador', salvador: 'America/El_Salvador',
  nicaragua: 'America/Managua', costarica: 'America/Costa_Rica', panama: 'America/Panama',
  dominicana: 'America/Santo_Domingo', republicadominicana: 'America/Santo_Domingo',
  usa: 'America/New_York', eeuu: 'America/New_York',
};

function normalizarPais(s){
  return (s||'honduras').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z]/g,'');
}
function tzDePais(pais){ return PAIS_TZ[normalizarPais(pais)] || 'America/Tegucigalpa'; }
function nombrePais(pais){
  const n = normalizarPais(pais);
  const f = ZONAS_HORARIO.find(z=>normalizarPais(z.pais)===n);
  if(f) return f.pais.split(' (')[0];
  return (pais||'Honduras').trim() || 'Honduras';
}
function parseHoraStr(v){
  const m = String(v||'').match(/^(\d{1,2}):(\d{2})\s*(am|pm)?$/i);
  if(!m) return null;
  let h = Number(m[1]), min = Number(m[2]);
  if(m[3]?.toLowerCase()==='pm' && h<12) h+=12;
  if(m[3]?.toLowerCase()==='am' && h===12) h=0;
  if(h<0||h>23||min<0||min>59) return null;
  return { h, min };
}
// Convierte hora en un pais a Date UTC, para hoy o mañana en ese pais
function horaPaisAFecha(horaStr, pais){
  const hora = parseHoraStr(horaStr);
  if(!hora) return null;
  const tz = tzDePais(pais);
  const ahora = new Date();
  const fmt = new Intl.DateTimeFormat('en-US',{timeZone: tz, year:'numeric', month:'2-digit', day:'2-digit'});
  const p = fmt.formatToParts(ahora);
  const get = t => Number(p.find(x=>x.type===t).value);
  let y=get('year'), mo=get('month'), d=get('day');
  // Offset de ese pais para esa fecha
  const offsetMin = (dateUtc) => {
    const parts = new Intl.DateTimeFormat('en-US',{timeZone: tz, hour:'2-digit', minute:'2-digit', hourCycle:'h23'}).formatToParts(dateUtc);
    const hh = Number(parts.find(x=>x.type==='hour').value);
    const mm = Number(parts.find(x=>x.type==='minute').value);
    const utcH = dateUtc.getUTCHours(), utcM = dateUtc.getUTCMinutes();
    let diff = (hh*60+mm)-(utcH*60+utcM);
    if(diff>720) diff-=1440; if(diff<-720) diff+=1440;
    return diff;
  };
  let utc = new Date(Date.UTC(y, mo-1, d, hora.h, hora.min));
  utc = new Date(utc.getTime() - offsetMin(utc)*60000);
  if(utc.getTime() <= Date.now()) utc = new Date(utc.getTime() + 86400000);
  return utc;
}
function formatearEnPais(date, pais){
  const tz = tzDePais(pais);
  return new Intl.DateTimeFormat('es',{timeZone: tz, hour:'2-digit', minute:'2-digit', hourCycle:'h23'}).format(date);
}
function formatearHorario(inicio, duracion){
  const fin = new Date(inicio.getTime() + duracion*3600000);
  return ZONAS_HORARIO.map(z=>{
    const formato = new Intl.DateTimeFormat('es',{timeZone: z.tz, weekday:'short', day:'2-digit', month:'2-digit', hour:'2-digit', minute:'2-digit', hourCycle:'h23'});
    return `• ${z.pais}: *${formato.format(inicio)}* — *${formato.format(fin)}*`;
  }).join('\n');
}
function leerProgramaciones(chat){
  try{ const data = Array.isArray(chat.groupSchedule) ? chat.groupSchedule : JSON.parse(chat.groupSchedule||'[]'); return Array.isArray(data)?data:[]; }catch{ return []; }
}

export async function procesarHorarios(sock){
  if(sock._leviGroupScheduleRunning) return;
  sock._leviGroupScheduleRunning = true;
  try{
    for(const chat of db.getChat()){
      if(chat.primaryBot && !mismaPersona(chat.primaryBot, botJid(sock))) continue;
      let events = leerProgramaciones(chat);
      const vencidos = events.filter(e=>e && Number.isFinite(Number(e.at)) && Number(e.at)<=Date.now() && ['abrir','cerrar'].includes(e.action)).sort((a,b)=>a.at-b.at);
      for(const evento of vencidos){
        try{
          await sock.groupSettingUpdate(chat.id, evento.action==='cerrar' ? 'announcement' : 'not_announcement');
          events = events.filter(e=>e!==evento);
          // Si es diario, se reprograma para mañana
          if(evento.repeat==='daily'){
            events.push({ action: evento.action, at: evento.at + 86400000, repeat: 'daily', pais: evento.pais || 'Honduras', hora: evento.hora });
          }
          db.setChat(chat.id, 'groupSchedule', events);
          try{ await sock.sendMessage(chat.id,{ text: `🛡️ Grupo ${evento.action==='cerrar'?'cerrado 🔒':'abierto 🔓'} según el horario programado (${evento.pais||''}).` }); }catch{}
        }catch{}
      }
    }
  }finally{ sock._leviGroupScheduleRunning = false; }
}
let _horariosSock=null, _horariosTimer=null;
export function iniciarHorarios(sock){
  _horariosSock = sock || _horariosSock;
  if(_horariosTimer) return;
  _horariosTimer = setInterval(()=>{ if(_horariosSock) procesarHorarios(_horariosSock).catch(()=>{}); }, 30000);
  _horariosTimer.unref?.();
  if(_horariosSock) procesarHorarios(_horariosSock).catch(()=>{});
}
export function detenerHorarios(){ if(_horariosTimer){ clearInterval(_horariosTimer); _horariosTimer=null; } _horariosSock=null; }

export default {
  command: ['grupo'],
  category: 'group',
  description: 'Abrir, cerrar, programar por pais. Ej: grupo cerrar 5:00 abrir 6:00 Honduras',
  groupOnly: true, isAdmin: true, botAdmin: true,
  async run({ msg, sock, args, usedPrefix }){
    iniciarHorarios(sock);
    const accion = (args[0]||'').toLowerCase();
    const resto = args.slice(1).join(' ');

    // .grupo cerrar 5:00 abrir 6:00 Honduras  (TODO EN UNO)
    if(['cerrar','close','programar','schedule'].includes(accion)){
      const m = resto.match(/^(?:cerrar\s+)?(\d{1,2}:\d{2}\s*(?:am|pm)?)\s+abrir\s+(\d{1,2}:\d{2}\s*(?:am|pm)?)\s*([a-záéíóúñ ]+)?/i);
      if(m){
        const pais = m[3]?.trim() || 'Honduras';
        const cerrarDate = horaPaisAFecha(m[1], pais);
        const abrirDate = horaPaisAFecha(m[2], pais);
        if(!cerrarDate || !abrirDate) return msg.reply('❌ Hora inválida. Uso: .grupo cerrar 5:00 abrir 6:00 Honduras');
        // Si hay programacion vieja, la borramos y ponemos la nueva
        db.setChat(msg.chat, 'groupSchedule', []);
        const eventos = [
          { action: 'cerrar', at: cerrarDate.getTime(), repeat: 'daily', pais: nombrePais(pais), hora: m[1].trim() },
          { action: 'abrir', at: abrirDate.getTime(), repeat: 'daily', pais: nombrePais(pais), hora: m[2].trim() },
        ];
        db.setChat(msg.chat, 'groupSchedule', eventos);
        return msg.reply(`✅ *PROGRAMADO - ${nombrePais(pais).toUpperCase()}*\n\n🔒 Cierra: *${m[1].trim()} ${nombrePais(pais)}*\n🔓 Abre: *${m[2].trim()} ${nombrePais(pais)}*\n\n🔁 Se repite todos los días.\n_Para cancelar: ${usedPrefix}grupo cancelar_`);
      }
      // .grupo cerrar 5:00 Honduras  (solo cerrar, programado)
      const m2 = resto.match(/^(\d{1,2}:\d{2}\s*(?:am|pm)?)\s*([a-záéíóúñ ]+)?$/i);
      if(m2 && resto.trim()){
        const pais = m2[2]?.trim() || 'Honduras';
        const fecha = horaPaisAFecha(m2[1], pais);
        if(!fecha) return msg.reply('❌ Hora inválida.');
        const existentes = leerProgramaciones(db.getChat(msg.chat));
        existentes.push({ action: accion==='cerrar'?'cerrar':'abrir', at: fecha.getTime(), repeat: 'daily', pais: nombrePais(pais), hora: m2[1].trim() });
        db.setChat(msg.chat, 'groupSchedule', existentes);
        return msg.reply(`✅ Programado: *${accion==='cerrar'?'🔒 Cierra':'🔓 Abre'} a las ${m2[1].trim()} ${nombrePais(pais)}* (todos los días)`);
      }
      // .grupo cerrar solo, ahora mismo
      if(!resto.trim()){
        await sock.groupSettingUpdate(msg.chat, accion==='cerrar'?'announcement':'not_announcement');
        return msg.reply(accion==='cerrar'?'🔒 Grupo cerrado correctamente.':'🔓 Grupo abierto correctamente.');
      }
    }

    if(['abrir','open'].includes(accion)){
      // .grupo abrir 6:00 Honduras
      const m2 = resto.match(/^(\d{1,2}:\d{2}\s*(?:am|pm)?)\s*([a-záéíóúñ ]+)?$/i);
      if(m2){
        const pais = m2[2]?.trim() || 'Honduras';
        const fecha = horaPaisAFecha(m2[1], pais);
        const existentes = leerProgramaciones(db.getChat(msg.chat));
        existentes.push({ action: 'abrir', at: fecha.getTime(), repeat: 'daily', pais: nombrePais(pais), hora: m2[1].trim() });
        db.setChat(msg.chat, 'groupSchedule', existentes);
        return msg.reply(`✅ Programado: *🔓 Abre a las ${m2[1].trim()} ${nombrePais(pais)}* (todos los días)`);
      }
      await sock.groupSettingUpdate(msg.chat, 'not_announcement');
      return msg.reply('🔓 Grupo abierto correctamente.');
    }
    if(['cancelar','cancel'].includes(accion)){
      db.setChat(msg.chat, 'groupSchedule', []);
      return msg.reply('🗑️ Todas las programaciones fueron canceladas.');
    }
    if(accion==='horario'){
      return msg.reply(`🕒 *HORA ACTUAL*\n\n• Honduras: *${formatearEnPais(new Date(),'Honduras')}*\n• Perú: *${formatearEnPais(new Date(),'Peru')}*\n• México: *${formatearEnPais(new Date(),'Mexico')}*\n• Colombia: *${formatearEnPais(new Date(),'Colombia')}*\n\nUso: ${usedPrefix}grupo cerrar 5:00 abrir 6:00 Honduras`);
    }
    if(['programar','schedule'].includes(accion) && !resto.trim()){
      return msg.reply(`Uso: ${usedPrefix}grupo cerrar 5:00 abrir 6:00 Honduras`);
    }

    const metadata = await sock.groupMetadata(msg.chat);
    const programaciones = leerProgramaciones(db.getChat(msg.chat));
    const estado = metadata.announce ? 'CERRADO 🔒' : 'ABIERTO 🔓';
    const pendientes = programaciones.filter(e=>e && Number.isFinite(Number(e.at))).sort((a,b)=>a.at-b.at).map(e=>{
      return `• ${e.action==='cerrar'?'🔒 Cierra':'🔓 Abre'}: ${e.hora||''} ${e.pais||'Honduras'} ${e.repeat==='daily'?'(diario)':''}`;
    });
    return msg.reply(
      `👥 *ESTADO DEL GRUPO*\n\n📌 Estado: *${estado}*\n📅 Programaciones: *${pendientes.length}*\n${pendientes.length?pendientes.join('\n'):'Ninguna'}\n\n🕒 *HORA ACTUAL*\n• Honduras: *${formatearEnPais(new Date(),'Honduras')}*\n• Perú: *${formatearEnPais(new Date(),'Peru')}*\n\n📋 *COMANDOS*\n\n• ${usedPrefix}grupo cerrar 5:00 abrir 6:00 Honduras\n• ${usedPrefix}grupo cerrar 5:00 Honduras\n• ${usedPrefix}grupo abrir 6:00 Honduras\n• ${usedPrefix}grupo abrir\n• ${usedPrefix}grupo cerrar\n• ${usedPrefix}grupo cancelar\n• ${usedPrefix}grupo horario`
    );
  },
};
