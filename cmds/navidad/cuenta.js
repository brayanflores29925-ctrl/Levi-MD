export default {
  command: ['cuenta', 'cuentanavidad'], category: 'navidad', description: 'Cuenta regresiva para Navidad.',
  async run({ msg }) {
    const hoy = new Date();
    let navidad = new Date(hoy.getFullYear(), 11, 25);
    if (hoy > navidad) navidad.setFullYear(hoy.getFullYear() + 1);
    const dias = Math.ceil((navidad - hoy) / (1000*60*60*24));
    return msg.reply(`🎄 *CUENTA REGRESIVA* 🎄\n\nFaltan *${dias} días* para Navidad 🎅\n_¡Ve preparando los adornos! 🎁_`);
  },
};
