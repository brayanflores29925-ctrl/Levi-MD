const RECETAS = [
  { t: "Galletas de Jengibre", i: "Mezcla mantequilla, azucar morena, miel y especias. Anade harina, forma las galletas y hornea a 180C por 10 min." },
  { t: "Ponche Navideno", i: "Hierve agua con canela, piloncillo, tejocote, manzana y guayaba. Sirve caliente." },
  { t: "Pavo Navideno", i: "Marina el pavo con ajo, naranja y mantequilla. Hornea a 180C por 3 horas tapado." },
];
export default {
  command: ['recetanavidad', 'receta'], category: 'navidad', description: 'Receta navidena.',
  async run({ msg }) {
    const r = RECETAS[Math.floor(Math.random() * RECETAS.length)];
    return msg.reply("RECETA NAVIDENA\n\n" + r.t + "\n\n" + r.i);
  },
};
