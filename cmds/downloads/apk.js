/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
import { buscarApk } from "#lib/aptoide";
import { sendFicha, enlace, copiar } from "#lib/ui-kit";

const MAX_BYTES = 100 * 1024 * 1024;

export default {
  command: ["apk", "aptoide", "apkdl"],
  category: "downloads",
  description: "Buscar y descargar aplicaciones de Aptoide.",
  async run({ msg, sock, args, usedPrefix }) {
    const query = (args || []).join(" ").trim();
    if (!query) return msg.reply(`《✧》 Escribe el nombre de la aplicación. Ejemplo: ${usedPrefix}apk navegador`);
    if (query.length > 200) return msg.reply("《✧》 La búsqueda es demasiado larga.");
    let apk;
    try { apk = await buscarApk(query); }
    catch { return msg.reply("❌ No pude consultar Aptoide en este momento. Inténtalo de nuevo más tarde."); }
    if (!apk) return msg.reply("《✧》 No encontré una aplicación con enlace válido.");
    const size = apk.bytes ? `${(apk.bytes / 1048576).toFixed(1)} MB` : "Desconocido";
    const aviso = `⚠️ APK de terceros. Estado indicado por Aptoide: *${apk.rank}*. Verifica el archivo antes de instalarlo.`;
    const caption = `✰ ᩧ　𓈒　ׄ　*Aptoide* 　ׅ　✿\n\n➩ *Nombre ›* ${apk.name}\n❖ *Paquete ›* ${apk.package}\n✿ *Actualización ›* ${apk.updated}\n☆ *Tamaño ›* ${size}\n\n${aviso}`;
    if (!apk.bytes || apk.bytes > MAX_BYTES) {
      return sendFicha(sock, msg.chat, {
        titulo: apk.name,
        filas: [["Paquete", apk.package], ["Peso", size]],
        nota: `${aviso} Archivo grande o de tamaño desconocido: usa el enlace.`,
        botones: [enlace("⬇️ Descargar del origen", apk.url), copiar("📋 Copiar enlace", apk.url)],
        quoted: msg.full || msg,
      });
    }
    // Los controles ASCII y separadores no deben llegar a un nombre de archivo.
    // eslint-disable-next-line no-control-regex
    const safeName = apk.name.replace(/[\\/\x00-\x1f:*?"<>|]/g, "_").trim() || "aplicacion";
    try {
      await sock.sendMessage(msg.chat, { document: { url: apk.url }, mimetype: "application/vnd.android.package-archive", fileName: `${safeName}.apk`, caption }, { quoted: msg });
    } catch {
      await msg.reply("❌ Encontré la aplicación, pero no pude enviar el archivo. Inténtalo más tarde.");
    }
  },
};
