export default {
  name: "ppt",
  aliases: ["piedra"],
  category: "games",
  description: "Piedra papel o tijera",
  usage: ".ppt piedra",
  async handler(sock, ctx) {
    const op = ["piedra","papel","tijera"];
    const arg = (ctx.arg || "").toLowerCase();
    const user = op.find(o => arg.includes(o));
    const chat = ctx.chat || ctx.msg?.chat || ctx.from || ctx.jid;
    const quoted = ctx.msg || ctx.quoted || null;

    // Si no eligió nada -> mandar botones
    if (!user) {
      const texto = `✊✋✌️ *PIEDRA, PAPEL O TIJERA*\n\nElegí tu jugada abajo 👇`;
      try {
        await sock.sendMessage(chat, {
          text: texto,
          buttons: [
            { buttonId: `.ppt piedra`, buttonText: { displayText: '✊ Piedra' }, type: 1 },
            { buttonId: `.ppt papel`, buttonText: { displayText: '✋ Papel' }, type: 1 },
            { buttonId: `.ppt tijera`, buttonText: { displayText: '✌️ Tijera' }, type: 1 },
          ],
          headerType: 1,
        }, { quoted });
        return null;
      } catch (e) {
        return texto + `\n\n*.ppt piedra* / *.ppt papel* / *.ppt tijera*`;
      }
    }

    const bot = op[Math.floor(Math.random()*op.length)];
    const emoji = { piedra: '✊', papel: '✋', tijera: '✌️' };
    let res = "Empate 🤝";
    if ((user==="piedra"&&bot==="tijera")||(user==="papel"&&bot==="piedra")||(user==="tijera"&&bot==="papel")) res = "¡Ganaste! 🎉";
    if ((bot==="piedra"&&user==="tijera")||(bot==="papel"&&user==="piedra")||(bot==="tijera"&&user==="papel")) res = "Perdiste 😅";
    return `${emoji[user]} Vos: *${user}*\n🤖 Bot: *${bot}* ${emoji[bot]}\n\n${res}\n\n¿Otra vez? Escribí *.ppt*`;
  },
};
