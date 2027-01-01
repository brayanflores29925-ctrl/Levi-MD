/**
 * Levi-MD - clear/fantasmas con actividad real
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import fs from 'fs';
import { botJid } from "#serialize";
import db from '../../src/services/ginko-db.js';
import { esOwner } from "#lib/owner-check";

const ARCHIVO = './data/actividad.json';
let datos = { actividad: {}, auto: {}, base: {} };
try { datos = { ...datos, ...JSON.parse(fs.readFileSync(ARCHIVO, 'utf8')) }; } catch {}
let guardando = false;
function guardar() {
  if (guardando) return;
  guardando = true;
  setTimeout(() => {
    guardando = false;
    try { fs.mkdirSync('./data', { recursive: true }); fs.writeFileSync(ARCHIVO, JSON.stringify(datos)); } catch (e) { console.error('[CLEAR guardar]', e.message); }
  }, 15000);
}
const num = jid => String(jid).replace(/\D/g, '');
function parseTiempo(t) {
  const m = String(t || '').toLowerCase().match(/^(\d+)\s*(m|min|h|hora|horas|d|dia|dias|día|días)?$/);
  if (!m) return null;
  const n = parseInt(m[1]);
  const u = m[2] || 'd';
  if (u.startsWith('m')) return n * 60000;
  if (u.startsWith('h')) return n * 3600000;
  return n * 86400000;
}
const fmt = ms => {
  const m = Math.floor(ms / 60000);
  if (m < 60) return m + ' min';
  const h = Math.floor(m / 60);
  if (h < 48) return h + ' h';
  return Math.floor(h / 24) + ' días';
};
async function fantasmas(sock, chat, limite) {
  const meta = await sock.groupMetadata(chat);
  const ahora = Date.now();
  const lista = [];
  for (const p of meta.participants) {
    const jid = p.id;
    if (p.admin) continue;
    if (num(jid) === num(botJid(sock))) continue;
    if (esOwner({ senderId: jid })) continue;
    const ultimo = datos.actividad[chat]?.[jid] || datos.base[chat]?.[jid];
    if (!ultimo) {
      datos.base[chat] = datos.base[chat] || {};
      datos.base[chat][jid] = ahora;
      guardar();
      continue;
    }
    if (ahora - ultimo > limite) lista.push({ jid, hace: ahora - ultimo });
  }
  return lista.sort((a, b) => b.hace - a.hace);
}
async function sacar(sock, chat, lista) {
  let n = 0;
  for (const f of lista) {
    try { await sock.groupParticipantsUpdate(chat, [f.jid], 'remove'); n++; } catch {}
    await new Promise(r => setTimeout(r, 1500));
  }
  return n;
}
if (global.clearIntervalo) clearInterval(global.clearIntervalo);
  global.clearIntervalo = setInterval(async () => {
    const sock = global.clearSock;
    if (!sock) return;
    for (const [chat, limite] of Object.entries(datos.auto)) {
      try {
        const lista = await fantasmas(sock, chat, limite);
        if (!lista.length) continue;
        const n = await sacar(sock, chat, lista);
        if (n) await sock.sendMessage(chat, { text: `ꕥ *Clear automático:* saqué ${n} fantasma(s) por no hablar en ${fmt(limite)}.` });
      } catch (e) { console.error('[CLEAR auto]', e.message); }
    }
  }, 5 * 60 * 1000);
export default {
  command: ['clear', 'fantasmas'],
  category: 'group',
  description: 'Ver y sacar usuarios inactivos. Ej: .clear 24h, .clear auto 24h',
  isAdmin: true,
  before: async ({ msg, sock }) => {
    if (sock) global.clearSock = sock;
    if (!msg.chat?.endsWith('@g.us') || !msg.sender) return;
    datos.actividad[msg.chat] = datos.actividad[msg.chat] || {};
    datos.actividad[msg.chat][msg.sender] = Date.now();
    guardar();
  },
  run: async ({ msg, sock, args, command, usedPrefix }) => {
    global.clearSock = sock;
    if (!msg.chat.endsWith('@g.us')) return msg.reply('ꕥ Solo en grupos.');
    const a = args.map(x => x.toLowerCase());
    if (a[0] === 'auto') {
      if (['off', 'no', 'apagar'].includes(a[1])) {
        delete datos.auto[msg.chat]; guardar();
        return msg.reply('ꕥ Clear automático apagado.');
      }
      const limite = parseTiempo(a[1]);
      if (!limite) return msg.reply(`ꕥ Uso: *${usedPrefix}clear auto 24h* (o 5h, 2d). Apagar: *${usedPrefix}clear auto off*`);
      datos.auto[msg.chat] = limite; guardar();
      return msg.reply(`ꕥ Clear automático activado: quien no hable en *${fmt(limite)}* sale solo. Reviso cada 5 min.`);
    }
    const limite = parseTiempo(a.find(x => /^\d/.test(x))) || 30 * 86400000;
    const lista = await fantasmas(sock, msg.chat, limite);
    if (!lista.length) return msg.reply(`ꕥ No hay fantasmas de más de ${fmt(limite)}.\n> Ojo: la actividad se cuenta desde que se instaló esto.`);
    const lineas = lista.map((f, i) => `${i + 1}. @${f.jid.split('@')[0]} - hace ${fmt(f.hace)}`);
    const quiereSacar = command === 'clear' && a.some(x => ['kick', 'sacar', 'delete', 'del'].includes(x));
    if (!quiereSacar) {
      return sock.sendMessage(msg.chat, { text: `ꕥ *Fantasmas +${fmt(limite)}* (${lista.length})\n\n${lineas.join('\n')}\n\n> Para sacarlos: *${usedPrefix}clear ${args.find(x => /^\d/.test(x)) || '30d'} kick*`, mentions: lista.map(f => f.jid) }, { quoted: msg });
    }
    const n = await sacar(sock, msg.chat, lista);
    return sock.sendMessage(msg.chat, { text: `ꕥ Saqué *${n}/${lista.length}* fantasmas de +${fmt(limite)}:\n\n${lineas.join('\n')}`, mentions: lista.map(f => f.jid) }, { quoted: msg });
  }
};
