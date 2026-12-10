/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
import { downloadMediaMessage } from 'baileys';
const cache = new Map();
let listener = false;
function registrar(sock) {
  if (listener) return; listener = true;
  sock.ev.on("messages.upsert", async ({ messages }) => {
    for (const m of messages || []) {
      try {
        const inner = m.message?.viewOnceMessage?.message || m.message?.viewOnceMessageV2?.message;
        if (!inner) continue;
        const buf = await downloadMediaMessage(m, 'buffer', {}, { logger: console });
        if (buf?.length) { cache.set(m.key.id, { buf, video: !!inner.videoMessage, at: Date.now() }); setTimeout(()=>cache.delete(m.key.id), 10*60*1000); }
      } catch {}
    }
  });
}
export default {
  name: "ver", aliases: ["revelar"], category: "utility",
  description: "Revela fotos/videos de una sola vez",
  usage: ".ver",
  async handler(sock, ctx) {
    registrar(sock);
    const ctxInfo = ctx.full?.message?.extendedTextMessage?.contextInfo;
    const id = ctxInfo?.stanzaId;
    const hit = id ? cache.get(id) : null;
    if (!hit) return "❌ No la tengo guardada. El bot tiene que haber estado prendido cuando te la mandaron, y tenés que poner .ver respondiendo a esa foto sin haberla abierto antes. Mandate otra nueva y probá de nuevo.";
    await sock.sendMessage(ctx.chatId, hit.video ? { video: hit.buf, caption: "👁️ Revelado" } : { image: hit.buf, caption: "👁️ Revelado" }, { quoted: ctx.full });
  }
};
