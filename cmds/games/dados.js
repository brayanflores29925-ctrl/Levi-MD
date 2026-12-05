export default {
  name: "dados",
  aliases: ["dado"],
  category: "games",
  description: "Tira los dados",
  usage: ".dados",
  async handler(sock, ctx) {
    const d1 = Math.floor(Math.random()*6)+1;
    const d2 = Math.floor(Math.random()*6)+1;
    return `🎲 *DADOS*\n\nDado 1: ${d1}\nDado 2: ${d2}\nTotal: ${d1+d2}`;
  },
};
