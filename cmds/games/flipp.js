/** SPDX-License-Identifier: AGPL-3.0-only */
export default {
  name: "flipp",
  aliases: ["cara"],
  category: "games",
  description: "Cara o sello",
  usage: ".flipp",
  async handler(sock, ctx) {
    const r = Math.random() < 0.5 ? "Cara 🪙" : "Sello 👑";
    return `🪙 Salió: *${r}*`;
  },
};
