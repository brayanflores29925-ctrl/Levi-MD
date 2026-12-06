/** SPDX-License-Identifier: AGPL-3.0-only */
export default {
  name: "enigma",
  aliases: ["adivinanza"],
  category: "games",
  description: "Resuelve el enigma",
  usage: ".enigma",
  async handler(sock, ctx) {
    const list = ["Tengo cara pero no hablo, tengo manos pero no toco. ¿Qué soy? (reloj)", "Cuanto más me quitas, más grande soy. ¿Qué soy? (agujero)", "Tengo llaves pero no abro puertas. ¿Qué soy? (teclado)"];
    return `🧩 *ENIGMA*\n\n${list[Math.floor(Math.random()*list.length)]}`;
  },
};
