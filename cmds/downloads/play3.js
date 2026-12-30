import fetch from 'node-fetch';
import fs from 'fs';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { getSelectedResponse } from '#lib/interactive-response';
import { sendNativeQuickReply } from '#lib/native-reply';
import { buildBottomSheet, buildMessageParams } from '#lib/native-params';
import { createProgress, renderBar } from '#lib/progress';

const execFileAsync = promisify(execFile);
const BASE = 'https://gus-api-sioo.onrender.com/v1';
const PENDING_TTL = 10 * 60 * 1000;
const MAX_VIDEO = 100 * 1024 * 1024;

function getPending(sock) {
  if (!sock._shinPlay3Pending) sock._shinPlay3Pending = new Map();
  return sock._shinPlay3Pending;
}

function limpiarNombre(value) {
  return String(value || 'Levi-Bot')
    .replace(/[\\/:*?"<>|]/g, '')
    .slice(0, 70);
}

function buscarUrls(obj, out = []) {
  if (!obj) return [...new Set(out)];

  if (typeof obj === 'string') {
    if (/^https?:\/\//i.test(obj)) out.push(obj);
    return [...new Set(out)];
  }

  if (Array.isArray(obj)) {
    for (const item of obj) buscarUrls(item, out);
    return [...new Set(out)];
  }

  if (typeof obj === 'object') {
    for (const value of Object.values(obj)) {
      buscarUrls(value, out);
    }
  }

  return [...new Set(out)];
}

function obtenerUrl(result) {
  if (result?.url && /^https?:\/\//i.test(result.url)) {
    return result.url;
  }

  const urls = buscarUrls(result).filter(url =>
    !/thumbnail|\.jpg(?:\?|$)|\.png(?:\?|$)|\.webp(?:\?|$)/i.test(url)
  );

  return urls[0] || null;
}

async function pedirJson(endpoint, params = {}) {
  const url = new URL(BASE + endpoint);

  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, String(value));
  }

  const response = await fetch(url.toString());
  const json = await response.json();

  if (!response.ok || !json?.status) {
    throw new Error(json?.error || `Error de API (${response.status})`);
  }

  if (!json.result) throw new Error('La API no devolvió resultados.');

  return json.result;
}

async function descargarBuffer(url) {
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`No se pudo descargar el archivo (${response.status}).`);
  }

  const buffer = Buffer.from(await response.arrayBuffer());

  if (!buffer.length) throw new Error('El archivo recibido está vacío.');

  return buffer;
}


async function descargarConProgreso(url, prog, titulo, inicio = 10, fin = 80) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Error descargando: ${response.status}`);

  const total = Number(response.headers.get('content-length')) || 0;
  const partes = [];
  let recibidos = 0;
  let ultimo = 0;

  for await (const parte of response.body) {
    partes.push(Buffer.from(parte));
    recibidos += parte.length;

    if (total > 0) {
      const pct = Math.min(fin, inicio + (recibidos / total) * (fin - inicio));
      if (Date.now() - ultimo >= 1000) {
        await prog.update(
          `*${titulo}*\n${renderBar(pct, 9)}\n> ${Math.round(recibidos / 1048576)} MB recibidos`
        );
        ultimo = Date.now();
      }
    }
  }

  return Buffer.concat(partes);
}

function tiempoPlay3(ms) {
  const segundos = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(segundos / 60)}m ${segundos % 60}s`;
}

async function convertirVideo(buffer) {
  fs.mkdirSync('./tmp', { recursive: true });
  const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const input = `./tmp/play3v-${id}.bin`;
  const output = `./tmp/play3v-${id}.mp4`;
  try {
    fs.writeFileSync(input, buffer);
    let codec = '';
    try {
      const { stdout } = await execFileAsync('ffprobe', ['-v','error','-select_streams','v:0','-show_entries','stream=codec_name','-of','csv=p=0', input], { timeout: 30000 });
      codec = stdout.trim();
    } catch {}
    console.log('[play3] codec video:', codec || 'desconocido');
    const args = codec === 'h264'
      ? ['-y','-i',input,'-c','copy','-movflags','+faststart',output]
      : ['-y','-i',input,'-c:v','libx264','-vf',"scale='min(720,iw)':-2",'-profile:v','high','-pix_fmt','yuv420p','-preset','veryfast','-crf','23','-c:a','aac','-b:a','128k','-movflags','+faststart',output];
    await execFileAsync('ffmpeg', args, { timeout: 300000 });
    return fs.readFileSync(output);
  } catch (e) {
    console.error('[play3 ffmpeg]', e.message);
    return buffer;
  } finally {
    try { fs.unlinkSync(input); } catch {}
    try { fs.unlinkSync(output); } catch {}
  }
}

async function convertirAudio(buffer) {
  fs.mkdirSync('./tmp', { recursive: true });

  const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const input = `./tmp/play3-${id}.bin`;
  const output = `./tmp/play3-${id}.mp3`;

  try {
    fs.writeFileSync(input, buffer);

    await execFileAsync('ffmpeg', [
      '-y',
      '-i', input,
      '-vn',
      '-codec:a', 'libmp3lame',
      '-b:a', '192k',
      output
    ], { timeout: 120000 });

    return fs.readFileSync(output);
  } finally {
    try { fs.unlinkSync(input); } catch {}
    try { fs.unlinkSync(output); } catch {}
  }
}

function registrarListener(sock) {
  if (sock._shinPlay3Listener) return;
  sock._shinPlay3Listener = true;

  sock.ev.on('messages.upsert', async ({ messages }) => {
    for (const m of messages || []) {
      if (!m?.message || !m?.key || m.key.fromMe) continue;

      try {
        const pending = getPending(sock);
        if (!pending.size) continue;

        const reaction = m.message?.reactionMessage;

        if (reaction?.key?.id) {
          const job = pending.get(reaction.key.id);
          const emoji = String(reaction.text || '').trim();

          if (job && !job.processing && !job.completed) {
            if (emoji === '👍') await ejecutar(sock, job, 'audio', m);
            if (emoji === '❤️') await ejecutar(sock, job, 'video', m);
          }
          continue;
        }

        const selected = getSelectedResponse(m);
        const selectedId = String(selected?.id || '');
        const stanzaId = String(selected?.stanzaId || '');

        const match = selectedId.match(/^(s3_.+)_(audio|video)$/i);

        let job = null;
        let tipo = null;

        if (match) {
          const token = match[1];
          tipo = match[2].toLowerCase();
          job = sock._shinPlay3Tokens?.get(token);
          job = job ? pending.get(job) : null;
        }

        if (!job && stanzaId) {
          job = pending.get(stanzaId);
          if (job && /audio|mp3/i.test(selectedId)) tipo = 'audio';
          if (job && /video|mp4/i.test(selectedId)) tipo = 'video';
        }

        if (job && tipo && !job.processing && !job.completed) {
          await ejecutar(sock, job, tipo, m);
        }
      } catch (error) {
        console.error('[play3] Error de botones:', error?.message || error);
      }
    }
  });
}



async function ejecutar(sock, job, tipo, m) {
  if (job.processing || job.completed) return;
  job.processing = true;

  const inicio = Date.now();
  const prog = createProgress(sock, job.chat, {
    quoted: m,
    minGapMs: 1000
  });

  const actualizar = (titulo, pct, detalle = '') =>
    prog.update(`*${titulo}*
${renderBar(pct, 9)}
${detalle ? `> ${detalle}` : ''}`);

  try {
    await prog.start(
      `*Preparando descarga*
${renderBar(0, 9)}
> ${job.title}`
    );

    let result;
    let url;

    if (job.red === 'YouTube') {
      result = await pedirJson(
        tipo === 'audio' ? '/ytmp3' : '/ytmp4',
        { url: job.source }
      );
      url = obtenerUrl(result);
    } else {
      url = job.mediaUrl;
      result = job.result;
    }

    if (!url) throw new Error('No se encontró el enlace de descarga.');

    await actualizar('Descargando archivo', 10, job.title);

    let buffer = await descargarConProgreso(
      url, prog, 'Descargando archivo', 10, 80
    );

    const titulo = limpiarNombre(result?.title || job.title);

    if (tipo === 'video') {
      await actualizar('Preparando video MP4', 85, 'Procesando con FFmpeg');
      buffer = await convertirVideo(buffer);
    }

    if (tipo === 'audio' && job.red !== 'YouTube') {
      await actualizar('Preparando audio MP3', 85, 'Procesando con FFmpeg');
      buffer = await convertirAudio(buffer);
    }

    await actualizar('Enviando archivo', 90, titulo);

    if (tipo === 'audio') {
      await sock.sendMessage(job.chat, {
        audio: buffer,
        mimetype: 'audio/mpeg',
        fileName: `${titulo}.mp3`,
        ptt: false
      }, { quoted: m });
    } else {
      if (buffer.length > MAX_VIDEO) {
        throw new Error('El video supera el límite de 100 MB.');
      }

      await sock.sendMessage(job.chat, {
        video: buffer,
        mimetype: 'video/mp4',
        fileName: `${titulo}.mp4`,
        caption: `🎬 *${titulo}*

📥 Descargado con Levi Bot`
      }, { quoted: m });
    }

    job.completed = true;

    const duracion = tiempoPlay3(Date.now() - inicio);

    await prog.finish(
      `*✅ DESCARGA COMPLETADA*
${renderBar(100, 9)}
> ${titulo}
> ${tipo.toUpperCase()} · Tiempo total: ${duracion}`
    );

    await sock.sendMessage(job.chat, {
      react: { text: '✅', key: job.commandKey }
    }).catch(() => {});

    setTimeout(() => {
      getPending(sock).delete(job.cardId);
      sock._shinPlay3Tokens?.delete(job.token);
    }, 60000);

  } catch (error) {
    job.processing = false;
    await prog.fail(error.message || error);

    await sock.sendMessage(job.chat, {
      react: { text: '❌', key: job.commandKey }
    }).catch(() => {});
  }
}

export default {
  command: ['play3'],
  category: 'downloads',
  description: 'Descargas de YouTube, Facebook, Instagram y TikTok con botones.',

  run: async ({ msg, sock, args, usedPrefix }) => {
    const q = args.join(' ').trim();

    if (!q) {
      return msg.reply(
        `Uso: ${usedPrefix}play3 nombre o enlace de YouTube, Facebook, Instagram o TikTok`
      );
    }

    try {
      await msg.react('⏳');

      let red;
      let result;
      let source = q;

      if (/facebook\.com|fb\.watch/i.test(q)) {
        red = 'Facebook';
        result = await pedirJson('/facebook', { url: q });

      } else if (/instagram\.com/i.test(q)) {
        red = 'Instagram';
        result = await pedirJson('/instagram', { url: q });

      } else if (/tiktok\.com/i.test(q)) {
        red = 'TikTok';
        result = await pedirJson('/tiktok', { url: q });

      } else {
        red = 'YouTube';

        result = await pedirJson('/play', { q });

        source = result.source || (
          /^https?:\/\/(www\.)?(youtube\.com|youtu\.be)\//i.test(q)
            ? q
            : null
        );

        if (!source) {
          throw new Error('No se encontró el enlace original de YouTube.');
        }
      }

      const mediaUrl = red === 'YouTube' ? null : obtenerUrl(result);

      if (red !== 'YouTube' && !mediaUrl) {
        throw new Error('La API no devolvió un enlace multimedia.');
      }

      const titulo = String(
        result.title || result.caption || 'Contenido multimedia'
      ).slice(0, 180);

      const autor = result.author || result.username || '';
      const thumbnail = result.thumbnail || result.cover || '';

      // Miniatura de vista previa, con espera máxima de 4 segundos.
      let imageBuffer;
      if (thumbnail && /^https?:\/\//i.test(thumbnail)) {
        try {
          const imageResponse = await fetch(thumbnail, {
            signal: AbortSignal.timeout(1500)
          });
          if (imageResponse.ok) {
            const image = Buffer.from(await imageResponse.arrayBuffer());
            if (image.length <= 8 * 1024 * 1024) imageBuffer = image;
          }
        } catch {}
      }

      const token = `s3_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

      const caption =
        `乂 *LEVI BOT · ${red.toUpperCase()}*\n\n` +
        `> ❒ Título: *${titulo}*\n` +
        (autor ? `> ❒ Autor: *${autor}*\n` : '') +
        (result.duration ? `> ❒ Duración: *${result.duration}*\n` : '') +
        '\nSelecciona el formato de descarga.';

      registrarListener(sock);

      const params = buildMessageParams({
        bottomSheet: buildBottomSheet({
          inThreadLimit: 2,
          listTitle: titulo.slice(0, 60),
          buttonTitle: 'Más opciones'
        })
      });

      const sent = await sendNativeQuickReply({
        sock,
        jid: msg.chat,
        body: caption,
        footer: '❦ Levi Bot',
        title: '❦ Levi Bot',
        quoted: msg,
        params,
        imageBuffer,
        buttons: [
          { text: '🎵 Audio MP3', id: `${token}_audio` },
          { text: '🎬 Video MP4', id: `${token}_video` }
        ]
      });

      let card = sent?.sent ? { key: sent.key } : null;

      if (!card) {
        card = await sock.sendMessage(
          msg.chat,
          { text: caption + '\n\n👍 Audio | ❤️ Video' },
          { quoted: msg }
        );
      }

      if (!card?.key?.id) {
        throw new Error('No se pudo enviar la tarjeta de descarga.');
      }

      const job = {
        chat: msg.chat,
        cardId: card.key.id,
        commandKey: msg.key,
        token,
        red,
        result,
        source,
        mediaUrl,
        title: titulo,
        processing: false,
        completed: false
      };

      getPending(sock).set(card.key.id, job);

      if (!sock._shinPlay3Tokens) {
        sock._shinPlay3Tokens = new Map();
      }

      sock._shinPlay3Tokens.set(token, card.key.id);

      setTimeout(() => {
        const pending = getPending(sock);
        const current = pending.get(card.key.id);

        if (current === job && !job.processing) {
          pending.delete(card.key.id);
          sock._shinPlay3Tokens?.delete(token);
        }
      }, PENDING_TTL);

      await msg.react('✅').catch(() => {});
      return null;

    } catch (error) {
      await msg.react('❌').catch(() => {});
      return msg.reply(`❌ Error en play3: ${error.message || error}`);
    }
  }
};
