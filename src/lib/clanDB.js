/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
import fs from 'node:fs';
import path from 'node:path';
import { esOwner } from './owner-check.js';
const FILE = path.join(process.cwd(), 'data', 'clan.json');
fs.mkdirSync(path.dirname(FILE), { recursive: true });
let db = {};
try { db = JSON.parse(fs.readFileSync(FILE, 'utf8') || '{}'); } catch { db = {}; }
export function getClanDB(){ return db; }
export function persistClan(){ fs.writeFileSync(FILE, JSON.stringify(db, null, 2)); }
export function normJid(jid=''){
  jid = String(jid||'').trim();
  if(!jid) return jid;
  if(jid.includes('@')) return jid;
  if(jid.includes('-') || jid.length > 15) return `${jid}@g.us`;
  return `${jid}@s.whatsapp.net`;
}
export function getTarget(m){
  const ctx = m?.message?.extendedTextMessage?.contextInfo;
  return ctx?.mentionedJid?.[0] || ctx?.participant || null;
}
export const OWNER = ['574227188100@s.whatsapp.net','50494874330@s.whatsapp.net','50495939120@s.whatsapp.net','50493482934@s.whatsapp.net'];
export function isOwner(sender, m){
  return esOwner({
    msg: {
      key: m?.key || {},
      sender,
      senderPn: m?.senderPn,
      senderLid: m?.senderLid,
    },
    senderId: sender,
  });
}
export async function enviarBotones(sock, gid, texto, botones, quoted){
  try{
    await sock.sendMessage(gid, { text: texto, footer: 'Clan Free Fire', buttons: botones.map(b=>({ buttonId: b.id, buttonText: { displayText: b.text }, type: 1 })), headerType: 1 }, { quoted });
  }catch{
    await sock.sendMessage(gid, { text: texto + '\n\n' + botones.map(b=>`${b.text} -> ${b.id}`).join('\n') }, { quoted });
  }
}
export async function getFFProfile(uid, region='IND'){
  try{
    const { default: axios } = await import('axios');
    const { data } = await axios.get('https://freefireinfo-zy9l.onrender.com/api/v1/search-players', { params:{ keyword: uid, server: region.toUpperCase() }, timeout: 10000 });
    return data.infos?.[0] || null;
  }catch{ return null; }
}
export function candado(gid){
  const db = getClanDB();
  return !db[gid] || db[gid].activo !== true;
}
