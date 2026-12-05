export default {
  name: "ppt",
  aliases: ["piedra"],
  category: "games",
  description: "Piedra papel o tijera",
  usage: ".ppt piedra",
  async handler(sock, ctx) {
    const arg = (ctx.arg || "").toLowerCase();
    const op = ["piedra","papel","tijera"];
    const user = op.find(o => arg.includes(o));
    if (!user) return `✊✋✌️ Elegí: *.ppt piedra* / *.ppt papel* / *.ppt tijera*`;
    const bot = op[Math.floor(Math.random()*op.length)];
    let res = "Empate 🤝";
    if ((user==="piedra"&&bot==="tijera")||(user==="papel"&&bot==="piedra")||(user==="tijera"&&bot==="papel")) res = "¡Ganaste! 🎉";
    if ((bot==="piedra"&&user==="tijera")||(bot==="papel"&&user==="piedra")||(bot==="tijera"&&user==="papel")) res = "Perdiste 😅";
    return `Vos: ${user}\nBot: ${bot}\n\n${res}`;
  },
};
