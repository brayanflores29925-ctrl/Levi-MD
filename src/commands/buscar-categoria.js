/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
export default {
  all: async (m, { conn }) => {
    if (!m.text) return;
    let texto = m.text.toLowerCase();
    let menciono = m.mentionedJid && m.mentionedJid.includes(conn.user.jid);
    if (!menciono) return;
    if (!texto.includes('comando') && !texto.includes('descarga')) return;

    let categorias = ['descargas','anime','stickers','juegos','economia','grupos','perfil','utilidades','diversión','gacha','información','principal','herramientas','navidad','creador'];
    let catBuscada = categorias.find(c => texto.includes(c));
    if (!catBuscada) return m.reply('¿De qué categoría? Ej: descarga, anime, stickers');

    let encontrados = [];
    for (let p of Object.values(global.plugins || {})) {
      if (!p.command || !p.category) continue;
      if (String(p.category).toLowerCase().includes(catBuscada)) {
        let cmds = Array.isArray(p.command) ? p.command : [p.command];
        for (let c of cmds) encontrados.push('.' + c);
      }
      if (encontrados.length >= 4) break;
    }
    if (!encontrados.length) return m.reply('No encontré para ' + catBuscada);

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
  }
};
