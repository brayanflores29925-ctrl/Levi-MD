/**
 * Levi-MD - AntiLinks2
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import db from '../../src/services/ginko-db.js';
import { sendNativeQuickReply } from '../../src/lib/native-reply.js';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const IMAGE = path.resolve(DIR, '../../assets/antilinks2.png');

const PLATFORMS = [
  ['youtube', 'YouTube'],
  ['tiktok', 'TikTok'],
  ['telegram', 'Telegram'],
  ['twitter', 'X / Twitter'],
  ['facebook', 'Facebook'],
  ['discord', 'Discord'],
  ['instagram', 'Instagram'],
  ['pinterest', 'Pinterest'],
  ['whatsapp', 'WhatsApp'],
  ['other', 'Otros enlaces'],
  ['photos', 'Anti-Fotos'],
  ['audios', 'Anti-Audios'],
  ['stickers', 'Anti-Stickers']
];

const DOMAINS = {
  youtube: /(?:youtube\.com|youtu\.be|youtube-nocookie\.com)/i,
  tiktok: /(?:tiktok\.com|vm\.tiktok\.com)/i,
  telegram: /(?:t\.me|telegram\.me|telegram\.org)/i,
  twitter: /(?:x\.com|twitter\.com|t\.co)/i,
  facebook: /(?:facebook\.com|fb\.com|fb\.watch|m\.facebook\.com)/i,
  discord: /(?:discord\.gg|discord\.com|discordapp\.com)/i,
  instagram: /(?:instagram\.com)/i,
  pinterest: /(?:pinterest\.com|pin\.it)/i,
  whatsapp: /(?:chat\.whatsapp\.com|whatsapp\.com|wa\.me)/i
};

function config(chat) {
  let value = chat?.antiLinks2;
  if (typeof value === 'string') {
    try { value = JSON.parse(value); } catch { value = {}; }
  }
  return value && typeof value === 'object' ? value : {};
}

function save(jid, value) {
  db.setChat(jid, 'antiLinks2', value);
}

function buttonsFor(cfg, page) {
  const start = page * 5;
  const items = PLATFORMS.slice(start, start + 5);
  const buttons = items.map(([key, name]) => ({
    text: `${cfg[key] ? '🟢' : '🔴'} ${name}`,
    id: `antilinks2:toggle:${key}`
  }));

  buttons.push(
    { text: '🟢 ACTIVAR TODO', id: 'antilinks2:all:on' },
    { text: '🔴 DESACTIVAR TODO', id: 'antilinks2:all:off' }
  );

  if (page > 0) buttons.push({ text: '⬅️ ANTERIOR', id: `antilinks2:page:${page - 1}` });
  if (page + 1 < Math.ceil(PLATFORMS.length / 5)) buttons.push({ text: 'SIGUIENTE ➡️', id: `antilinks2:page:${page + 1}` });
  return buttons;
}

async function show({ msg, sock, page = 0 }) {
  const cfg = config(db.getChat(msg.chat));
  const lines = PLATFORMS.map(([key, name]) =>
    `${cfg[key] ? '🟢' : '🔴'} ${name}: *${cfg[key] ? 'ACTIVADO' : 'DESACTIVADO'}*`
  ).join('\n');

  const imageBuffer = fs.existsSync(IMAGE) ? fs.readFileSync(IMAGE) : null;

  return sendNativeQuickReply({
    sock,
    jid: msg.chat,
    title: 'LEVI BOT • ADMINISTRACIÓN',
    body: `*ANTI-LINKS 2*\n\n${lines}\n\nSelecciona una opción para cambiar su estado.`,
    footer: `Página ${page + 1} de ${Math.ceil(PLATFORMS.length / 5)}`,
    quoted: msg,
    buttons: buttonsFor(cfg, page),
    imageBuffer: imageBuffer || undefined
  });
}

export default {
  command: ['antilinks2', 'antilink2', 'antiurl'],
  category: 'group',
  description: 'Configura la protección de enlaces con botones.',
  isAdmin: true,
  run: async ({ msg, sock, args }) => {
    if (!msg.isGroup) return msg.reply('Este comando solo funciona en grupos.');

    let metadata;
    try {
      metadata = await sock.groupMetadata(msg.chat);
    } catch {
      return msg.reply('❌ No pude verificar los administradores del grupo.');
    }

    const sender = String(msg.sender || '').split(':')[0].split('@')[0];
    const isGroupAdmin = metadata?.participants?.some(participant => {
      const ids = [participant.id, participant.jid, participant.phoneNumber]
        .filter(Boolean)
        .map(id => String(id).split(':')[0].split('@')[0]);

      return ids.includes(sender) &&
        ['admin', 'superadmin'].includes(participant.admin);
    });

    if (!isGroupAdmin) {
      return msg.reply('⛔ Solo los administradores del grupo pueden utilizar .antilinks2.');
    }

    const action = [String(args?.[0] || '').toLowerCase(), String(args?.[1] || '').toLowerCase()];
    const cfg = config(db.getChat(msg.chat));

    // Los cambios de configuración requieren ser administrador real.
    if (action[0] === 'toggle' || action[0] === 'all') {
      let metadata;
      try {
        metadata = await sock.groupMetadata(msg.chat);
      } catch {
        return msg.reply('❌ No pude verificar los administradores del grupo.');
      }

      const sender = String(msg.sender || '').split(':')[0].split('@')[0];
      const admin = metadata?.participants?.some(participant => {
        const ids = [
          participant.id,
          participant.jid,
          participant.phoneNumber
        ].filter(Boolean).map(id => String(id).split(':')[0].split('@')[0]);

        return ids.includes(sender) &&
          ['admin', 'superadmin'].includes(participant.admin);
      });

      if (!admin) {
        return msg.reply('⛔ Solo los administradores del grupo pueden cambiar esta configuración.');
      }
    }

    if (action[0] === 'toggle' && PLATFORMS.some(([key]) => key === action[1])) {
      cfg[action[1]] = !cfg[action[1]];
      save(msg.chat, cfg);
      return show({ msg, sock, page: Math.floor(PLATFORMS.findIndex(([key]) => key === action[1]) / 5) });
    }

    if (action[0] === 'all' && ['on', 'off'].includes(action[1])) {
      for (const [key] of PLATFORMS) cfg[key] = action[1] === 'on';
      save(msg.chat, cfg);
      return show({ msg, sock });
    }

    if (action[0] === 'page') {
      const page = Math.max(0, Math.min(Math.ceil(PLATFORMS.length / 5) - 1, Number(action[1]) || 0));
      return show({ msg, sock, page });
    }

    return show({ msg, sock });
  }
};


function detectMedia(value, depth = 0) {
  if (!value || typeof value !== 'object' || depth > 8) return null;
  if (value.imageMessage) return 'photos';
  if (value.audioMessage) return 'audios';
  if (value.stickerMessage) return 'stickers';

  for (const child of Object.values(value)) {
    const found = detectMedia(child, depth + 1);
    if (found) return found;
  }
  return null;
}

export async function before({ msg, sock, groupMetadata, isAdmins, isBotAdmins }) {
  if (!msg?.isGroup || msg.isBot || !groupMetadata || isAdmins || !isBotAdmins) return;

  const cfg = config(db.getChat(msg.chat));
  const media = detectMedia(msg);
  let blocked = media && cfg[media]
    ? PLATFORMS.find(([key]) => key === media)?.[1]
    : null;

  if (!blocked && msg.text) {
    const urls = String(msg.text).match(/(?:https?:\/\/)?(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)+(?:\/[^\s]*)?/gi) || [];

    for (const url of urls) {
      const platform = Object.entries(DOMAINS).find(([, regex]) => regex.test(url));
      if (platform && cfg[platform[0]]) {
        blocked = PLATFORMS.find(([key]) => key === platform[0])?.[1];
        break;
      }
      if (!platform && cfg.other) {
        blocked = 'Otros enlaces';
        break;
      }
    }
  }

  if (!blocked) return;

  try {
    await sock.sendMessage(msg.chat, {
      delete: {
        remoteJid: msg.chat,
        fromMe: false,
        id: msg.key.id,
        participant: msg.key.participant || msg.sender
      }
    });
    await sock.sendMessage(msg.chat, {
      text: `⚠️ Mensaje eliminado por *${blocked}*.`
    });
  } catch (error) {
    console.error('[AntiLinks2]', error?.message || error);
  }
}
