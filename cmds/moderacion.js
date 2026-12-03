/** Levi-MD • SPDX-License-Identifier: AGPL-3.0-only */
import db from '../src/services/ginko-db.js';
import { mismaPersona } from '#lib/lid';
import { botJid } from '#serialize';
const activity = new Map();
const insultos = /\b(?:puta|puto|mierda|imbecil|idiota|pendejo|pendeja|malparido|hijoputa|cabron)\b/i;
export async function before({ msg, sock, groupMetadata }) {
  if (!msg.isGroup || msg.isBot || !msg.sender || !msg.key?.id) return;
  const chat = db.getChat(msg.chat) || {};
  const bot = botJid(sock);
  if (chat.primaryBot && !mismaPersona(chat.primaryBot, bot)) return;
  let muted; try { muted = JSON.parse(chat.mutedUsers || '[]'); } catch { muted = []; }
  const isMuted = Array.isArray(muted) && muted.some(id => mismaPersona(id, msg.sender));
  const text = msg.text || '';
  let spam = false;
  if (chat.antispam && text) {
    const now = Date.now(), k = `${msg.chat}:${msg.sender}`;
    const prev = (activity.get(k) || []).filter(t => now - t < 10000);
    prev.push(now); activity.set(k, prev);
    if (activity.size > 2000) for (const [key, value] of activity) if (now - value.at(-1) > 10000) activity.delete(key);
    if (activity.size > 3000) activity.delete(activity.keys().next().value);
    spam = text.length > 4000 || prev.length > 6;
  }
  if (!isMuted && !spam && !(chat.antipalabrotas && insultos.test(text))) return;
  const meta = groupMetadata || await sock.groupMetadata(msg.chat).catch(() => null);
  if (!meta?.participants) return;
  const find = id => meta.participants.find(p => [p.id, p.lid, p.phoneNumber].some(x => x && mismaPersona(x, id)));
  if (find(msg.sender)?.admin || !find(bot)?.admin) return;
  await sock.sendMessage(msg.chat, { delete: { remoteJid: msg.chat, fromMe: false, id: msg.key.id, participant: msg.key.participant || msg.sender } }).catch(() => {});
}
