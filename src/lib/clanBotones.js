/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
import { sendInteractive, quickReply } from '#interactive';
export async function enviarBotonesClan(sock, gid, texto, botones, quoted){
  // botones = [{ id:'#voy', text:'✅ Voy' }]
  const btns = botones.map(b => quickReply(b.text, b.id));
  await sendInteractive({ sock, jid: gid, body: texto, title: 'Clan Free Fire', buttons: btns, quoted });
}
