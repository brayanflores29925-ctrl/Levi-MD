const REGALOS = [
  "Un set de tazas personalizadas con fotos de recuerdos.",
  "Auriculares inalambricos con cancelacion de ruido.",
  "Una vela aromatica artesanal con esencia de pino o canela.",
  "Un rompecabezas personalizado con una foto especial.",
  "Una planta o un pequeno bonsai para escritorio.",
];
export default {
  command: ['regalonavidad', 'regalo'], category: 'navidad', description: 'Idea de regalo navideno.',
  async run({ msg }) {
    const r = REGALOS[Math.floor(Math.random() * REGALOS.length)];
    return msg.reply("IDEA DE REGALO NAVIDENO\n\n" + r);
  },
};
