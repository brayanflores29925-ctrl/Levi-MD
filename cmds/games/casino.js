export default {
  name: "casino",
  aliases: ["slot"],
  category: "games",
  description: "Casino",
  usage: ".casino",
  async handler(sock, ctx) {
    const s = ["🍒","🍋","🔔","⭐","💎","🍇"];
    const r = [0,1,2].map(()=> s[Math.floor(Math.random()*s.length)]);
    const win = r[0]===r[1] && r[1]===r[2];
    return `🎰 | ${r.join(" | ")}\n\n${win ? "¡JACKPOT! 🎉💰" : "Suerte la próxima 😅"}`;
  },
};
