/**
 * Levi-MD
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { randomInt } from "#lib/random";
import db from "../src/services/ginko-db.js";
import { xpRange, CRECIMIENTO_LEVEL } from "#lib/xp";

export async function before({ msg }) {
  if (!msg?.sender || msg.isBot) return;

  const user = db.getUser(msg.sender);
  if (!user) return;

  const currentExp = user.exp || 0;
  if (currentExp <= 0) return;

  const mult = global.multiplier || 2;
  let currentLevel = user.level || 0;
  if (currentExp < xpRange(currentLevel + 1, mult, CRECIMIENTO_LEVEL).min) {
    return;
  }

  const beforeLevel = currentLevel;
  while (currentExp >= xpRange(currentLevel + 1, mult, CRECIMIENTO_LEVEL).min) {
    currentLevel += 1;
  }

  if (beforeLevel !== currentLevel) {
    db.setUser(msg.sender, "level", currentLevel);
    if (currentLevel % 5 === 0) {
      const coinBonus = randomInt(5000, 8000);
      const expBonus = randomInt(100, 500);
      if (msg.isGroup && msg.chat) {
        const chatUser = db.getChatUser(msg.chat, msg.sender);
        if (chatUser) {
          db.setChatUser(msg.chat, msg.sender, "coins", (chatUser.coins || 0) + coinBonus);
        }
      }
      db.setUser(msg.sender, "exp", currentExp + expBonus);
    }
    const { min, max } = xpRange(currentLevel, mult, CRECIMIENTO_LEVEL);
    db.setUser(msg.sender, "minxp", min);
    db.setUser(msg.sender, "maxxp", max);
  }
}
