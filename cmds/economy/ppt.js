/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
import { botJid } from "#serialize";
import { randomInt, pickRandom } from "#lib/random";
import { getSelectedResponse } from "#lib/interactive-response";
import { sendNativeQuickReply } from "#lib/native-reply";
import db from '../../src/services/ginko-db.js';
import { tiempoLargo as msToTime } from "#lib/tiempo";

// -- Listener igual que play --
function registrarListenerPpt(sock) {
  if (sock._pptListener) return;
  sock._pptListener = true;
  sock.ev.on("messages.upsert", async ({ messages, type }) => {
    if (type !== "notify") return;
    for (const m of messages || []) {
      if (!m?.message || m.key.fromMe) continue;
      try {
        const sel = getSelectedResponse(m);
        const id = String(sel?.id || "");
        if (id.includes("ppt")) {
          const mov = id.includes("piedra") ? "piedra" : id.includes("papel") ? "papel" : id.includes("tijera") ? "tijera" : null;
          if (mov) await jugarPpt(sock, m.key.remoteJid, mov, m);
          continue;
        }
        const txt = String(m.message?.conversation || m.message?.extendedTextMessage?.text || "").trim().toLowerCase();
        if (["✊ piedra", "piedra", "✋ papel", "papel", "✌️ tijera", "tijera"].includes(txt)) {
          const ultimo = sock._pptUltimo?.get(m.key.remoteJid);
          if (ultimo && Date.now() - ultimo < 60000) {
            const mov = txt.includes("piedra") ? "piedra" : txt.includes("papel") ? "papel" : "tijera";
            await jugarPpt(sock, m.key.remoteJid, mov, m);
          }
        }
      } catch {}
    }
  });
}
async function jugarPpt(sock, chatId, eleccion, m) {
  const opciones = ["piedra", "papel", "tijera"];
  const bot = opciones[Math.floor(Math.random() * 3)];
  const emojis = { piedra: "✊", papel: "✋", tijera: "✌️" };
  let res = "";
  if (eleccion === bot) res = "¡Empate! 🤝";
  else if ((eleccion === "piedra" && bot === "tijera") || (eleccion === "papel" && bot === "piedra") || (eleccion === "tijera" && bot === "papel")) res = "¡Ganaste! 🎉";
  else res = "Perdiste 😢";
  const texto = `✊✋✌️ *PIEDRA, PAPEL O TIJERA*\n\n> Tú › *${emojis[eleccion]} ${eleccion}*\n> Bot › *${emojis[bot]} ${bot}*\n\n*${res}*`;
  try { await sock.sendMessage(chatId, { text: texto }, { quoted: m }); } catch {}
}

export default {
  command: ['ppt'],
  category: 'economy',
  description: 'Jugar piedra, papel o tijera con el bot.',
  run: async ({ msg, sock, args, usedPrefix, command, text }) => {
    const chatId = msg.chat;
    const chatData = db.getChat(chatId);
    if (chatData.adminonly || !chatData.economy) {
      return msg.reply(`ꕥ Los comandos de *Economía* están desactivados en este grupo.\n\nUn *administrador* puede activarlos con el comando:\n» *${usedPrefix}economy on*`);
    }
    const botId = botJid(sock);
    const botSettings = db.getSettings(botId);
    const monedas = botSettings.currency;
    const botname = botSettings.namebot;
    db.setCreate('chat_users', [chatId, msg.sender], 'lastppt', 0);
    const user = db.getChatUser(chatId, msg.sender);
    const remainingTime = user.lastppt - Date.now();
    if (remainingTime > 0) {
      return msg.reply(`ꕥ Debes esperar *${msToTime(remainingTime)}* antes de jugar nuevamente.`);
    }
    const options = ['piedra', 'papel', 'tijera'];
    const userChoice = args[0]?.trim().toLowerCase();
    if (!options.includes(userChoice)) {
      try {
        const r = await sendNativeQuickReply({
          sock,
          jid: chatId,
          body: `✊✋✌️ *PIEDRA, PAPEL O TIJERA*

Elegí tu jugada abajo 👇`,
          footer: `${botname}`,
          title: `✊✋✌️ PPT`,
          quoted: msg,
          buttons: [
            { text: '✊ Piedra', id: `${usedPrefix}ppt piedra` },
            { text: '✋ Papel', id: `${usedPrefix}ppt papel` },
            { text: '✌️ Tijera', id: `${usedPrefix}ppt tijera` },
          ],
        });
        if (r?.sent) return;
        throw new Error('native no enviado');
      } catch (e) {
        console.log("ppt botones fallaron:", e?.message);
        return msg.reply(`《✧》 Usa el comando así:
› *${usedPrefix + command} piedra*, *papel* o *tijera*`);
      }
    }
    const botChoice = pickRandom(options);
    const result = determineWinner(userChoice, botChoice);
    const reward = randomInt(3000, 5500);
    const loss = randomInt(1000, 3000);
    const tieReward = randomInt(800, 1500);
    let newCoins = user.coins || 0;
    let newBank = user.bank || 0;
    if (result === 'win') {
      newCoins += reward;
      db.setChatUser(chatId, msg.sender, 'coins', newCoins);
      await sock.sendMessage(chatId, { text: `ꕥ Ganaste.\n\n> ✿ *Tu elección ›* ${userChoice}\n> ✿ *${botname} eligió ›* ${botChoice}\n> ✿ *${monedas} ›* ¥${reward.toLocaleString()}` }, { quoted: msg });
    } else if (result === 'lose') {
      const total = newCoins + newBank;
      const actualLoss = Math.min(loss, total);
      if (newCoins >= actualLoss) {
        newCoins -= actualLoss;
        db.setChatUser(chatId, msg.sender, 'coins', newCoins);
      } else {
        const remaining = actualLoss - newCoins;
        newCoins = 0;
        newBank = Math.max(0, newBank - remaining);
        db.setChatUser(chatId, msg.sender, 'coins', 0);
        db.setChatUser(chatId, msg.sender, 'bank', newBank);
      }
      await sock.sendMessage(chatId, { text: `ꕥ Perdiste.\n\n> ✿ *Tu elección ›* ${userChoice}\n> ✿ *${botname} eligió ›* ${botChoice}\n> ✿ *${monedas} ›* -¥${actualLoss.toLocaleString()}` }, { quoted: msg });
    } else {
      newCoins += tieReward;
      db.setChatUser(chatId, msg.sender, 'coins', newCoins);
      await sock.sendMessage(chatId, { text: `ꕥ Empate.\n\n> ✿ *Tu elección ›* ${userChoice}\n> ✿ *${botname} eligió ›* ${botChoice}\n> ✿ *${monedas} ›* +¥${tieReward.toLocaleString()}` }, { quoted: msg });
    }
    db.setChatUser(chatId, msg.sender, 'lastppt', Date.now() + 1 * 60 * 1000);
  }
};

function determineWinner(user, bot) {
  if (user === bot) return 'tie';
  if ((user === 'piedra' && bot === 'tijera') || (user === 'papel' && bot === 'piedra') || (user === 'tijera' && bot === 'papel')) {
    return 'win';
  }
  return 'lose';
}
