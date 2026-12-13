const FRASES = [
  "Que la magia de la Navidad llene tu hogar de amor, paz y mucha felicidad. 🎄✨",
  "En esta Navidad, que no falte amor, que sobre paz y que abunde felicidad. ❤️",
  "La Navidad no es una fecha, es un sentimiento que se vive en familia. 🎅",
  "Que cada luz del árbol te recuerde que siempre hay esperanza. 🌟",
];
export default {
  command: ['frasenavidad', 'frase'], category: 'navidad', description: 'Frase navideña bonita.',
  async run({ msg }) {
    return msg.reply(`💌 *FRASE NAVIDEÑA*\n\n"${FRASES[Math.floor(Math.random()*FRASES.length)]}"\n\n_¡Feliz Navidad! 🎄_`);
  },
};
