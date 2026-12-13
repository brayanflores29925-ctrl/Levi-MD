let handler = async (m, { conn, text }) => {
  let pregunta = (m.text || '').toLowerCase();
  let menciono = m.mentionedJid && m.mentionedJid.includes(conn.user.jid);
  if (!menciono && !pregunta.includes('comando')) return;
  let categorias = ['descargas','anime','stickers','juegos','economia','grupos','perfil','utilidades','diversión','gacha','información','principal','herramientas','navidad','creador'];
  let catBuscada = categorias.find(c => pregunta.includes(c));
  if (!catBuscada) return;
  let encontrados = [];
  for (let p of Object.values(global.plugins || {})) {
    if (!p.command || !p.category) continue;
    if (p.category.toLowerCase().includes(catBuscada)) {
      let cmds = Array.isArray(p.command) ? p.command : [p.command];
      for (let c of cmds) encontrados.push('.' + c);
    }
    if (encontrados.length >= 4) break;
  }
  if (!encontrados.length) return m.reply('No encontré comandos para ' + catBuscada);
  await conn.sendMessage(m.chat, {
    text: `Encontré estos 4 para *${catBuscada}*:`,
    interactiveMessage: {
      body: { text: `Comandos de ${catBuscada}, toca Copiar:` },
      footer: { text: 'Toca un botón para copiar' },
      nativeFlowMessage: {
        buttons: encontrados.slice(0, 4).map(c => ({
          name: 'cta_copy',
          buttonParamsJson: JSON.stringify({ display_text: '📋 Copiar ' + c, copy_code: c })
        }))
      }
    }
  }, { quoted: m });
};
handler.customPrefix = /./;
handler.command = new RegExp;
export default handler;
