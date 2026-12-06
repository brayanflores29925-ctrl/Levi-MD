/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
import { sendFicha, enlace, copiar } from '#lib/ui-kit';
import { state } from '#lib/theme';

const MAX_ENVIO = 100 * 1024 * 1024;

export default {
  command: ['apk', 'aptoide', 'apkdl'],
  category: 'downloads',
  description: 'Buscar y descargar aplicaciones de Aptoide.',

  run: async ({ msg, sock, args }) => {
    if (!args?.length) {
      return msg.reply('《✧》 Escribe el nombre de la aplicación.');
    }

    const query = args.join(' ').trim();

    try {
      const url = `https://ws75.aptoide.com/api/7/apps/search/query=${encodeURIComponent(query)}/limit=1/mature=false`;

      const response = await fetch(url, {
        headers: { 'User-Agent': 'Mozilla/5.0' },
        signal: AbortSignal.timeout(15000)
      });

      if (!response.ok) {
        throw new Error(`Aptoide respondió HTTP ${response.status}`);
      }

      const data = await response.json();

      if (data?.info?.status === 'FAIL') {
        throw new Error(data.errors?.[0]?.description || 'Error en Aptoide.');
      }

      const app = data?.datalist?.list?.[0];

      if (!app) {
        return msg.reply('《✧》 No se encontraron aplicaciones.');
      }

      const name = String(app.name || 'Aplicación');
      const packageName = String(app.package || 'Desconocido');
      const sizeBytes = Number(app.file?.filesize || app.size || 0);
      const size = sizeBytes > 0
        ? `${(sizeBytes / 1024 / 1024).toFixed(1)} MB`
        : 'Desconocido';

      const downloadUrl = app.file?.path || app.file?.path_alt;

      if (!downloadUrl || !/^https:\/\/pool\.apk\.aptoide\.com\//i.test(downloadUrl)) {
        return msg.reply('《✧》 Aptoide no proporcionó un enlace de descarga válido.');
      }

      const caption =
        `✰ ᩧ　𓈒　ׄ　Aptoide 　ׅ　✿\n\n` +
        `➩ *Nombre ›* ${name}\n` +
        `❖ *Paquete ›* ${packageName}\n` +
        `✿ *Última actualización ›* ${app.updated || 'Desconocido'}\n` +
        `☆ *Tamaño ›* ${size}`;

      if (sizeBytes > MAX_ENVIO) {
        return sendFicha(sock, msg.chat, {
          titulo: name,
          filas: [
            ['Paquete', packageName],
            ['Tamaño', size],
            ['Estado', 'Demasiado grande para enviarlo como archivo']
          ],
          nota: 'Puedes consultar la descarga en el origen.',
          botones: [
            enlace('⬇️ Descargar del origen', downloadUrl),
            copiar('📋 Copiar enlace', downloadUrl)
          ],
          quoted: msg.full || msg
        });
      }

      await sock.sendMessage(
        msg.chat,
        {
          document: { url: downloadUrl },
          mimetype: 'application/vnd.android.package-archive',
          fileName: `${name.replace(/[\\/:*?"<>|]/g, '_')}.apk`,
          caption
        },
        { quoted: msg }
      );

    } catch (error) {
      const detail = String(error?.message || error);

      if (/ENOSPC|no space left/i.test(detail)) {
        return msg.reply('《✧》 El servidor del bot se quedó sin espacio. Hay que liberar almacenamiento en el alojamiento.');
      }

      if (/timeout|aborted/i.test(detail)) {
        return msg.reply('《✧》 Aptoide tardó demasiado en responder. Intenta nuevamente.');
      }

      return msg.reply(state('error', { detail }));
    }
  }
};
