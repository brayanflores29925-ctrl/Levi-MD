export default {
  name: "registrargrupo",
  aliases: ["registrar", "reggrupo"],
  category: "group",
  description: "Registrar grupo - activar un plan",
  usage: ".registrargrupo",
  ownerOnly: true,
  async handler(sock, ctx) {
    return await sock.sendMessage(ctx.chatId, {
      text: "Comando registrargrupo agregado. Configuralo a tu gusto."
    }, { quoted: ctx.full });
  }
};
