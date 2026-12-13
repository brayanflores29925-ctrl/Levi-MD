export default {
  command: ['amigoinvisible', 'amigo'], category: 'navidad', description: 'Sorteo de Amigo Invisible por privado.',
  groupOnly: true, isAdmin: true,
  async run({ msg, sock, args }) {
    if (args[0] !== 'confirmar') return msg.reply("AMIGO INVISIBLE\n\nSolo admins pueden sortear.\nPara sortear usa:\n.amigoinvisible confirmar\n\nSe manda por PRIVADO a cada uno a quien le toca, no se publica en el grupo.");
    const meta = await sock.groupMetadata(msg.chat);
    const parts = meta.participants.map(p => p.id).filter(id => id !== sock.user.id);
    if (parts.length < 2) return msg.reply("Necesitan ser al menos 2 personas.");
    const shuffled = [...parts].sort(() => 0.5 - Math.random());
    let ok = 0;
    for (let i = 0; i < shuffled.length; i++) {
      const de = shuffled[i];
      const para = shuffled[(i + 1) % shuffled.length];
      try {
        await sock.sendMessage(de, { text: "AMIGO INVISIBLE\n\nTe toco regalarle a: @" + para.split("@")[0] + "\n\nNo se lo digas a nadie!", mentions: [para] });
        ok++;
      } catch {}
    }
    return msg.reply("Sorteo listo. Le mande por privado a " + ok + " personas a quien les toca.");
  },
};
