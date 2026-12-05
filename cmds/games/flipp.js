export default {
  name: "flipp",
  aliases: ["moneda","cara"],
  category: "games",
  description: "Cara o sello",
  usage: ".flipp",
  async handler(sock, ctx) {
    const r = Math.random() < 0.5 ? "Cara 🪙" : "Sello 👑";
    return `🪙 Salió: *${r}*`;
  },
};
