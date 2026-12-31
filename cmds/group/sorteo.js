/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */

import { getSelectedResponse } from '#lib/interactive-response';
import { sendNativeQuickReply } from '#lib/native-reply';

const ESPERA = 5 * 60 * 1000;
const PAUSA = ms => new Promise(resolve => setTimeout(resolve, ms));

function normalizarJid(jid = '') {
  return String(jid).replace(/:\d+@/, '@').trim();
}

function obtenerSorteos(sock) {
  if (!sock._leviSorteos) sock._leviSorteos = new Map();
  return sock._leviSorteos;
}

function limpiar(job) {
  if (job.timer) clearTimeout(job.timer);
  job.timer = null;
}

async function actualizarEstado(sock, job, texto, mentions = []) {
  const contenido = { text: texto, mentions };

  if (job.statusMsg?.key?.id) {
    contenido.edit = job.statusMsg.key;
  }

  const actualizado = await sock.sendMessage(job.chat, contenido);

  if (actualizado?.key) job.statusMsg = actualizado;

  return job.statusMsg;
}

async function terminar(sock, job, texto, mentions = []) {
  if (job.finished) return;

  job.finished = true;
  limpiar(job);
  obtenerSorteos(sock).delete(job.chat);

  await actualizarEstado(sock, job, texto, mentions).catch(() => {});
}

async function siguienteGanador(sock, job) {
  if (job.finished) return;

  limpiar(job);

  const disponibles = job.candidatos.filter(
    jid => !job.usados.has(normalizarJid(jid))
  );

  if (!disponibles.length) {
    return terminar(
      sock,
      job,
      `🎟️ *SORTEO FINALIZADO*\n\n` +
      `🏆 Premio: *${job.premio}*\n` +
      `Ya no quedan participantes disponibles.`
    );
  }

  const ganador = disponibles[
    Math.floor(Math.random() * disponibles.length)
  ];

  job.usados.add(normalizarJid(ganador));
  job.ganador = ganador;
  job.token = `sorteo_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
  job.processing = false;

  const aviso =
    `${job.ultimoMotivo ? `${job.ultimoMotivo}\n\n` : ''}` +
    `🎉 *¡TENEMOS UN POSIBLE GANADOR!*\n\n` +
    `🏆 Premio: *${job.premio}*\n` +
    `👤 Participante: @${ganador.split('@')[0]}\n\n` +
    `Tienes *5 minutos* para confirmar con el botón *SÍ*.\n` +
    `Si pulsas *NO* o no respondes, se elegirá otra persona.`;

  job.ultimoMotivo = '';

  await actualizarEstado(sock, job, aviso, [ganador]);

  const tarjeta = await sendNativeQuickReply({
    sock,
    jid: job.chat,
    title: '🎟️ LEVI BOT · SORTEO',
    body:
      `¿Aceptas recibir el premio?\n\n` +
      `🏆 ${job.premio}\n\n` +
      `⏳ Tiempo disponible: 5 minutos.`,
    footer: 'Levi Bot · Responde solamente el ganador',
    quoted: job.statusMsg,
    buttons: [
      { text: '✅ SÍ, ACEPTO', id: `${job.token}_si` },
      { text: '❌ NO, RECHAZO', id: `${job.token}_no` }
    ]
  });

  if (!tarjeta?.sent || !tarjeta?.key?.id) {
    return terminar(
      sock,
      job,
      '❌ No se pudieron enviar los botones. El sorteo fue cancelado.'
    );
  }

  job.cardId = tarjeta.key.id;

  job.timer = setTimeout(async () => {
    if (job.finished || !job.ganador) return;

    job.ultimoMotivo =
      `⏰ @${job.ganador.split('@')[0]} no respondió a tiempo.`;

    await siguienteGanador(sock, job);
  }, ESPERA);

  job.timer.unref?.();
}

function registrarListener(sock) {
  if (sock._leviSorteoListener) return;
  sock._leviSorteoListener = true;

  sock.ev.on('messages.upsert', async ({ messages }) => {
    for (const m of messages || []) {
      if (!m?.message || !m?.key || m.key.fromMe) continue;

      try {
        const chat = m.key.remoteJid;
        if (!chat?.endsWith('@g.us')) continue;

        const job = obtenerSorteos(sock).get(chat);
        if (!job || job.finished || job.processing) continue;

        const respuesta = getSelectedResponse(m);
        if (!respuesta?.id || !respuesta?.stanzaId) continue;
        if (respuesta.stanzaId !== job.cardId) continue;

        const match = String(respuesta.id).match(/^(sorteo_.+)_(si|no)$/);
        if (!match || match[1] !== job.token) continue;

        const participante = m.key.participant || m.key.remoteJid;

        // Los botones de otras personas se ignoran sin generar spam.
        if (
          normalizarJid(participante) !==
          normalizarJid(job.ganador)
        ) continue;

        job.processing = true;
        limpiar(job);

        if (match[2] === 'si') {
          return await terminar(
            sock,
            job,
            `🎉 *¡PREMIO CONFIRMADO!*\n\n` +
            `🏆 Premio: *${job.premio}*\n` +
            `🥳 Ganador: @${job.ganador.split('@')[0]}\n\n` +
            `¡Felicidades!`,
            [job.ganador]
          );
        }

        job.ultimoMotivo =
          `❌ @${job.ganador.split('@')[0]} rechazó el premio.`;

        await siguienteGanador(sock, job);

      } catch (error) {
        console.error('[sorteo] Error:', error?.message || error);
      }
    }
  });
}

export default {
  command: ['sorteo'],
  category: 'group',
  description: 'Realiza un sorteo grupal con confirmación del ganador.',
  isAdmin: true,
  isGroup: true,

  run: async ({ msg, sock, args, participants }) => {
    const premio = args.join(' ').trim();

    if (!premio) {
      return msg.reply(
        '🎟️ Escribe el premio.\nEjemplo: .sorteo Una recarga de saldo'
      );
    }

    if (!Array.isArray(participants) || participants.length < 2) {
      return msg.reply('❌ No pude obtener los participantes del grupo.');
    }

    const sorteos = obtenerSorteos(sock);

    if (sorteos.has(msg.chat)) {
      return msg.reply('⚠️ Ya hay un sorteo activo en este grupo.');
    }

    const botJids = new Set(
      [sock.user?.id, sock.user?.lid, sock.user?.jid]
        .filter(Boolean)
        .map(normalizarJid)
    );

    const candidatos = [
      ...new Set(
        participants
          .filter(p => {
            const ids = [p?.id, p?.lid, p?.jid]
              .filter(Boolean)
              .map(normalizarJid);

            return !ids.some(id => botJids.has(id));
          })
          .map(p => p?.id || p?.lid || p?.jid)
          .filter(jid =>
            typeof jid === 'string' && jid.includes('@')
          )
      )
    ];

    if (!candidatos.length) {
      return msg.reply('❌ No encontré participantes para el sorteo.');
    }

    const job = {
      chat: msg.chat,
      premio,
      candidatos,
      usados: new Set(),
      ganador: null,
      token: null,
      cardId: null,
      timer: null,
      statusMsg: null,
      ultimoMotivo: '',
      processing: false,
      finished: false
    };

    sorteos.set(msg.chat, job);
    registrarListener(sock);

    // Un solo mensaje de progreso que se va editando.
    job.statusMsg = await sock.sendMessage(msg.chat, {
      text:
        `🎟️ *SORTEO INICIADO*\n\n` +
        `🏆 Premio: *${premio}*\n` +
        `👥 Participantes: *${candidatos.length}*\n\n` +
        `🕐 Preparando el sorteo...`
    });

    const relojes = ['🕐', '🕒', '🕕', '🕘'];

    for (const reloj of relojes) {
      await actualizarEstado(
        sock,
        job,
        `🎟️ *SORTEO EN PROCESO*\n\n` +
        `🏆 Premio: *${premio}*\n` +
        `👥 Participantes: *${candidatos.length}*\n\n` +
        `${reloj} *ELIGIENDO AL GANADOR...*\n` +
        `🍀 ¡Mucha suerte!`
      ).catch(() => {});

      await PAUSA(650);
    }

    await siguienteGanador(sock, job);
  }
};
