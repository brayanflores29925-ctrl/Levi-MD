/** Levi-MD • SPDX-License-Identifier: AGPL-3.0-only */
import db from '../../src/services/ginko-db.js';
import { botJid } from '#serialize';
import { mismaPersona } from '#lib/lid';

// ============================================================
// ZONAS HORARIAS
// ============================================================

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

// ============================================================
// UTILIDADES
// ============================================================

function parseHoraUTC(value) {
  const match = String(value || '').match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;

  const h = Number(match[1]);
  const min = Number(match[2]);

  if (h < 0 || h > 23 || min < 0 || min > 59) return null;

  return { h, min };
}

function obtenerInicioUTC(hora) {
  const inicio = new Date();
  inicio.setUTCHours(hora.h, hora.min, 0, 0);

  if (inicio.getTime() <= Date.now()) {
    inicio.setUTCDate(inicio.getUTCDate() + 1);
  }

  return inicio;
}

function formatearHorario(inicio, duracion) {
  const fin = new Date(inicio.getTime() + duracion * 3600000);

  return ZONAS_HORARIO.map(z => {
    const formato = new Intl.DateTimeFormat('es', {
      timeZone: z.tz,
      weekday: 'short',
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    });

    return `• ${z.pais}: *${formato.format(inicio)}* — *${formato.format(fin)}*`;
  }).join('\n');
}

function leerProgramaciones(chat) {
  try {
    const data = Array.isArray(chat.groupSchedule)
      ? chat.groupSchedule
      : JSON.parse(chat.groupSchedule || '[]');

    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

// ============================================================
// AUTO-EJECUTOR DE PROGRAMACIONES
// Reutiliza el sistema groupSchedule de Levi-MD.
// ============================================================

export async function procesarHorarios(sock) {
  if (sock._leviGroupScheduleRunning) return;

  sock._leviGroupScheduleRunning = true;

  try {
    for (const chat of db.getChat()) {
      if (chat.primaryBot && !mismaPersona(chat.primaryBot, botJid(sock))) {
        continue;
      }

      let events = leerProgramaciones(chat);

      const vencidos = events
        .filter(e =>
          e &&
          Number.isFinite(Number(e.at)) &&
          Number(e.at) <= Date.now() &&
          ['abrir', 'cerrar'].includes(e.action)
        )
        .sort((a, b) => a.at - b.at);

      for (const evento of vencidos) {
        try {
          await sock.groupSettingUpdate(
            chat.id,
            evento.action === 'cerrar' ? 'announcement' : 'not_announcement'
          );

          events = events.filter(e => e !== evento);
          db.setChat(chat.id, 'groupSchedule', events);

          try {
            await sock.sendMessage(chat.id, {
              text: `🛡️ Grupo ${evento.action === 'cerrar' ? 'cerrado' : 'abierto'} según el horario programado.`
            });
          } catch {}
        } catch {
          // Si falla, permanece guardado para el siguiente intento.
        }
      }
    }
  } finally {
    sock._leviGroupScheduleRunning = false;
  }
}

let _horariosSock = null;
let _horariosTimer = null;

export function iniciarHorarios(sock) {
  _horariosSock = sock || _horariosSock;
  if (_horariosTimer) return;

  _horariosTimer = setInterval(() => {
    if (_horariosSock) procesarHorarios(_horariosSock).catch(() => {});
  }, 30000);

  _horariosTimer.unref?.();

  if (_horariosSock) procesarHorarios(_horariosSock).catch(() => {});
}

export function detenerHorarios() {
  if (_horariosTimer) {
    clearInterval(_horariosTimer);
    _horariosTimer = null;
  }
  _horariosSock = null;
}

// ============================================================
// COMANDO #GRUPO
// ============================================================

export default {
  command: ['grupo'],
  category: 'group',
  description: 'Abrir, cerrar, programar y consultar horarios internacionales.',
  groupOnly: true,
  isAdmin: true,
  botAdmin: true,

  async run({ msg, sock, args, usedPrefix }) {
    iniciarHorarios(sock);

    const accion = (args[0] || '').toLowerCase();

    // --------------------------------------------------------
    // ABRIR
    // --------------------------------------------------------

    if (['abrir', 'open'].includes(accion)) {
      await sock.groupSettingUpdate(msg.chat, 'not_announcement');
      return msg.reply('🔓 Grupo abierto correctamente.');
    }

    // --------------------------------------------------------
    // CERRAR
    // --------------------------------------------------------

    if (['cerrar', 'close'].includes(accion)) {
      await sock.groupSettingUpdate(msg.chat, 'announcement');
      return msg.reply('🔒 Grupo cerrado correctamente.');
    }

    // --------------------------------------------------------
    // CANCELAR
    // --------------------------------------------------------

    if (['cancelar', 'cancel'].includes(accion)) {
      db.setChat(msg.chat, 'groupSchedule', []);
      return msg.reply('🗑️ Todas las programaciones del grupo fueron canceladas.');
    }

    // --------------------------------------------------------
    // HORARIO MULTI-PAÍS
    // --------------------------------------------------------

    if (accion === 'horario') {
      let inicio = new Date();
      let duracion = 1;

      if (args[1]) {
        const hora = parseHoraUTC(args[1]);

        if (!hora) {
          return msg.reply(
            `❌ Hora inválida.\nUso: ${usedPrefix}grupo horario HH:MM [horas]`
          );
        }

        inicio = obtenerInicioUTC(hora);
      }

      if (args[2] !== undefined) {
        if (!/^\d+$/.test(args[2])) {
          return msg.reply('❌ La duración debe ser un número entero.');
        }

        duracion = Number(args[2]);
      }

      if (!Number.isInteger(duracion) || duracion < 1 || duracion > 168) {
        return msg.reply('❌ La duración debe estar entre 1 y 168 horas.');
      }

      return msg.reply(
        `🕒 *HORARIO MULTI-PAÍS*\n\n` +
        `📅 Fecha UTC: *${inicio.toISOString().slice(0, 16).replace('T', ' ')}*\n` +
        `⏱️ Duración: *${duracion} hora(s)*\n\n` +
        `${formatearHorario(inicio, duracion)}\n\n` +
        `_La hora indicada se interpreta en UTC._`
      );
    }

    // --------------------------------------------------------
    // PROGRAMAR APERTURA Y CIERRE
    // --------------------------------------------------------

    if (['programar', 'schedule'].includes(accion)) {
      const hora = parseHoraUTC(args[1]);

      if (!hora) {
        return msg.reply(
          `❌ Formato incorrecto.\n\n` +
          `Uso: ${usedPrefix}grupo programar HH:MM [horas]\n` +
          `Ejemplo: ${usedPrefix}grupo programar 22:00 2`
        );
      }

      let duracion = 1;

      if (args[2] !== undefined) {
        if (!/^\d+$/.test(args[2])) {
          return msg.reply('❌ La duración debe ser un número entero.');
        }

        duracion = Number(args[2]);
      }

      if (!Number.isInteger(duracion) || duracion < 1 || duracion > 168) {
        return msg.reply('❌ La duración debe estar entre 1 y 168 horas.');
      }

      const existentes = leerProgramaciones(db.getChat(msg.chat));

      if (existentes.length) {
        return msg.reply(
          `⚠️ Ya existen programaciones pendientes.\n` +
          `Usa ${usedPrefix}grupo cancelar antes de crear otra.`
        );
      }

      const inicio = obtenerInicioUTC(hora);
      const fin = new Date(inicio.getTime() + duracion * 3600000);

      const eventos = [
        { action: 'abrir', at: inicio.getTime() },
        { action: 'cerrar', at: fin.getTime() }
      ];

      db.setChat(msg.chat, 'groupSchedule', eventos);

      return msg.reply(
        `📅 *PROGRAMACIÓN GUARDADA*\n\n` +
        `🔓 Apertura: *${inicio.toISOString().slice(11, 16)} UTC*\n` +
        `🔒 Cierre: *${fin.toISOString().slice(11, 16)} UTC*\n` +
        `⏱️ Duración: *${duracion} hora(s)*\n\n` +
        `🌎 *HORARIOS POR PAÍS*\n\n` +
        `${formatearHorario(inicio, duracion)}\n\n` +
        `✅ El bot abrirá y cerrará el grupo automáticamente.\n\n` +
        `_Para cancelar: ${usedPrefix}grupo cancelar_`
      );
    }

    // --------------------------------------------------------
    // ESTADO GENERAL
    // --------------------------------------------------------

    const metadata = await sock.groupMetadata(msg.chat);
    const programaciones = leerProgramaciones(db.getChat(msg.chat));

    const estado = metadata.announce ? 'CERRADO 🔒' : 'ABIERTO 🔓';

    const pendientes = programaciones
      .filter(e => e && Number.isFinite(Number(e.at)))
      .sort((a, b) => a.at - b.at)
      .map(e => {
        const fecha = new Date(e.at).toISOString().replace('T', ' ').slice(0, 16);
        return `• ${e.action.toUpperCase()}: ${fecha} UTC`;
      });

    return msg.reply(
      `👥 *ESTADO DEL GRUPO*\n\n` +
      `📌 Estado: *${estado}*\n` +
      `📅 Programaciones: *${pendientes.length}*\n` +
      `${pendientes.length ? pendientes.join('\n') : 'Ninguna'}\n\n` +
      `🕒 *HORARIO ACTUAL POR PAÍS*\n\n` +
      `${formatearHorario(new Date(), 1)}\n\n` +
      `📋 *COMANDOS DISPONIBLES*\n\n` +
      `• ${usedPrefix}grupo abrir\n` +
      `• ${usedPrefix}grupo cerrar\n` +
      `• ${usedPrefix}grupo horario\n` +
      `• ${usedPrefix}grupo horario 22:00 2\n` +
      `• ${usedPrefix}grupo programar 22:00 2\n` +
      `• ${usedPrefix}grupo cancelar\n\n` +
      `_Todas las horas de programación utilizan UTC._`
    );
  },
};
