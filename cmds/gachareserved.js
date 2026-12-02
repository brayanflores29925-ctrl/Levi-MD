/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
import log from "#logger";
import chalk from 'chalk';
import db from '../src/services/ginko-db.js';
import { limpiarRolls, rollsDe } from "#lib/gacha-shared";

const limpiarTiros = async () => {
  try {
    const ahora = Date.now();
    const allChats = db.getChat();
    for (const chat of allChats) {
      if (!chat.rolls) continue;
      const rolls = rollsDe(chat);
      if (!limpiarRolls(rolls, ahora)) continue;
      db.setChat(chat.id, 'rolls', rolls);
      if (chat.ultimoRoll && !rolls[chat.ultimoRoll]) {
        db.setChat(chat.id, 'ultimoRoll', '');
      }
    }
  } catch {
    log.info(chalk.gray('Error limpiando rolls'));
  }
};

// .unref(): no debe impedir la salida limpia del proceso ni mutar DB al importar
setInterval(limpiarTiros, 1800000).unref?.();
setTimeout(limpiarTiros, 10000).unref?.();
