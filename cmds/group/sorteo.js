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

function obtenerPendientes(sock) {
  if (!sock._leviSorteoPending) sock._leviSorteoPending = new Map();
  return sock._leviSorteoPending;
}

function obtenerTokens(sock) {
  if (!sock._leviSorteoTokens) sock._leviSorteoTokens = new Map();
  return sock._leviSorteoTokens;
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
  if (job.cardId) obtenerPendientes(sock).delete(job.cardId);
  if (job.token) obtenerTokens(sock).delete(job.token);

  await sock.sendMessage(job.chat, { text: texto, mentions }).catch(() => {});
}

async function elegirGanador(sock, job) {
  if (job.finished) return;

  const ganador = job.candidatos[
    Math.floor(Math.random() * job.candidatos.length)
  ];

  job.ganador = ganador;
  const infoGanador = (job.participantesInfo || []).find(p => [p?.id, p?.lid, p?.jid].filter(Boolean).map(normalizarJid).includes(normalizarJid(ganador)));
  job.ganadorIds = [...new Set([ganador, infoGanador?.id, infoGanador?.lid, infoGanador?.jid].filter(Boolean))];
  job.token = `sr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
  job.processing = false;

  const aviso =
    `🎉 *¡TENEMOS UN POSIBLE GANADOR!*\n\n` +
    `🏆 Premio: *${job.premio}*\n` +
    `👤 Participante: @${ganador.split('@')[0]}\n\n` +
    `Tienes *5 minutos* para confirmar con el botón *SÍ*.\n` +
    `Si pulsas *NO* o no respondes, el sorteo finalizará.\n` +
    `⚠️ No habrá una segunda oportunidad.`;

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
      { text: '✅ SÍ, ACEPTO', id: 'sorteo:si' },
      { text: '❌ NO, RECHAZO', id: 'sorteo:no' }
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

  // Mismo sistema de asociación de botones utilizado por play3.
  obtenerPendientes(sock).set(job.cardId, job);
  obtenerTokens(sock).set(job.token, job.cardId);

  job.timer = setTimeout(async () => {
    if (job.finished || !job.ganador) return;

    await terminar(
      sock,
      job,
      `⏰ *SORTEO FINALIZADO*\n\n` +
      `🏆 Premio: *${job.premio}*\n` +
      `👤 @${job.ganador.split('@')[0]} no respondió dentro de los 5 minutos.\n\n` +
      `❌ No hubo confirmación del ganador.\n` +
      `🎟️ El sorteo ha terminado.`,
      [job.ganador]
    );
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
        const selectedId = String(respuesta?.id || '');
        const stanzaId = String(respuesta?.stanzaId || '');

        const match = selectedId.match(/^(sr_.+)_(si|no)$/i);
        let respuestaJob = null;

        // Primero busca por token, igual que play3.
        if (match) {
          const cardId = obtenerTokens(sock).get(match[1]);
          if (cardId) respuestaJob = obtenerPendientes(sock).get(cardId);
        }

        // Alternativa: asociación mediante stanzaId, como play3.
        if (!respuestaJob && stanzaId) {
          respuestaJob = obtenerPendientes(sock).get(stanzaId);
        }

        console.log('[sorteo] respuesta', selectedId, 'stanza', stanzaId, 'card', job.cardId);
        if (!respuestaJob || respuestaJob !== job) continue;
        const accion = match?.[2]?.toLowerCase() || (/acepto|\bs[ií]\b/i.test(selectedId) ? 'si' : /rechazo|\bno\b/i.test(selectedId) ? 'no' : null);
        if (!accion) continue;
        if (match && match[1] !== job.token && stanzaId !== job.cardId) continue;

        const idsTocaron = [m.key.participant, m.key.participantAlt, m.key.remoteJidAlt].filter(Boolean).map(normalizarJid);
        const idsGanador = (job.ganadorIds?.length ? job.ganadorIds : [job.ganador]).map(normalizarJid);
        console.log('[sorteo] boton', selectedId, 'tocaron', idsTocaron, 'ganador', idsGanador);
        if (!idsTocaron.some(id => idsGanador.includes(id))) continue;

        job.processing = true;
        limpiar(job);

        if (accion === 'si') {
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

        await terminar(
          sock,
          job,
          `❌ *SORTEO FINALIZADO*\n\n` +
          `🏆 Premio: *${job.premio}*\n` +
          `👤 @${job.ganador.split('@')[0]} rechazó el premio.\n\n` +
          `No se elegirán más participantes.`,
          [job.ganador]
        );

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
    const accionBtn = (args[0] || '').toLowerCase();
    if (['si', 'sí', 'no'].includes(accionBtn)) {
      const job = obtenerSorteos(sock).get(msg.chat);
      if (!job || job.finished || !job.ganador) return;
      const ids = [msg.sender, msg.senderPn, msg.senderLid, msg.key?.participant, msg.key?.participantAlt].filter(Boolean).map(normalizarJid);
      const idsGanador = (job.ganadorIds?.length ? job.ganadorIds : [job.ganador]).map(normalizarJid);
      console.log('[sorteo] btn-cmd', accionBtn, ids, idsGanador);
      if (!ids.some(id => idsGanador.includes(id))) return msg.reply('⚠️ Solo el ganador puede responder.');
      job.processing = true; limpiar(job);
      return terminar(sock, job, accionBtn === 'no'
        ? `❌ *SORTEO FINALIZADO*\n\n🏆 Premio: *${job.premio}*\n👤 @${job.ganador.split('@')[0]} rechazó el premio.`
        : `🎉 *¡PREMIO CONFIRMADO!*\n\n🏆 Premio: *${job.premio}*\n🥳 Ganador: @${job.ganador.split('@')[0]}\n\n¡Felicidades!`, [job.ganador]);
    }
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
      participantesInfo: participants,
      ganador: null,
      token: null,
      cardId: null,
      timer: null,
      statusMsg: null,
      processing: false,
      finished: false
    };

    sorteos.set(msg.chat, job);
    registrarListener(sock);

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

    await elegirGanador(sock, job);
  }
};
