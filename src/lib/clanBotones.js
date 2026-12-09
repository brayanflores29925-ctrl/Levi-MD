import { sendInteractive, quickReply } from '#interactive';
export async function enviarBotonesClan(sock, gid, texto, botones, quoted){
  // botones = [{ id:'#voy', text:'✅ Voy' }]
  const btns = botones.map(b => quickReply(b.text, b.id));
  await sendInteractive({ sock, jid: gid, body: texto, title: 'Clan Free Fire', buttons: btns, quoted });
}
