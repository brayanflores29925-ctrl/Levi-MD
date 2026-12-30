/**
 * Levi-MD - Instagram fix
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import fetch from 'node-fetch'
import fs from 'fs'
import { execFile } from 'child_process'
import { promisify } from 'util'
const execFileAsync = promisify(execFile);
import { state } from '#lib/theme';

export default {
  command: ['instagram', 'ig', 'reel'],
  category: 'downloads',
  description: 'Descargar un reel de Instagram.',
  run: async ({ msg, sock, args, usedPrefix, command }) => {
    if (!args[0]) {
      return msg.reply('《✧》 Por favor, ingrese un enlace de Instagram.')
    }
    if (!args[0].match(/instagram\.com\/(p|reel|share|tv|stories)\//)) {
      return msg.reply('《✧》 El enlace no parece *válido*. Asegúrate de que sea de *Instagram*.')
    }
    try {
      const data = await getInstagramMedia(args[0])
      if (!data || !data.url) return msg.reply('《✧》 No se pudo obtener el contenido. Instagram bloqueó la descarga, intentá con otro link.')
      const caption = `ㅤ۟∩　ׅ　★ ໌　ׅ　🅘𝖦 🅓ownload　ׄᰙ\n\n${data.title ? `𖣣ֶㅤ֯⌗ ❀  ⬭ *Usuario* › ${data.title}\n` : ''}${data.caption ? `𖣣ֶㅤ֯⌗ ❀  ⬭ *Descripción* › ${data.caption}\n` : ''}${data.like ? `𖣣ֶㅤ֯⌗ ❀  ⬭ *Likes* › ${data.like}\n` : ''}${data.views ? `𖣣ֶㅤ֯⌗ ❀  ⬭ *Vistas* › ${data.views}\n` : ''}${data.duration ? `𖣣ֶㅤ֯⌗ ❀  ⬭ *Duración* › ${data.duration}\n` : ''}𖣣ֶㅤ֯⌗ ❀  ⬭ *Enlace* › ${args[0]}`
      if (data.type === 'video') {
        const buffer = await convertirVideo(data.url)
        await sock.sendMessage(msg.chat, { video: buffer, caption, mimetype: 'video/mp4', fileName: 'ig.mp4' }, { quoted: msg })
      } else if (data.type === 'image') {
        await sock.sendMessage(msg.chat, { image: { url: data.url }, caption }, { quoted: msg })
      } else {
        throw new Error('Contenido no soportado.')
      }
    } catch (e) {
      await msg.reply(state('error', { detail: e.message }))
    }
  }
}

async function getInstagramMedia(url) {
  // Se construyen todos los endpoints con optional chaining; el filtro final
  // descarta los que quedaron con `undefined`/`null` dentro, así que una API
  // sin configurar no se intenta en vez de pedir «undefined/dl/instagram».
  const APIs = global.APIs || {};
  const endpointGinko = `${APIs?.Ginko?.url}/dl/instagram?url=${encodeURIComponent(url)}&key=${APIs?.Ginko?.key || ''}`;
  const endpointOota = `${APIs?.ootaizumi?.url}/downloader/instagram/v1?url=${encodeURIComponent(url)}`;
  const endpointDelirius = `${APIs?.delirius?.url}/download/instagram?url=${encodeURIComponent(url)}`;
  const endpointZenz = `${APIs?.zenzxz?.url}/download/instagram?url=${encodeURIComponent(url)}`;

  const apis = [
    { endpoint: endpointGinko, extractor: (res) => {
        if (!res?.status || !res?.data?.length) return null
        const media = res.data[0]
        if (!media?.url) return null
        return { type: 'video', title: null, caption: null, format: 'mp4', url: media.url, thumbnail: media.thumbnail || null }
      }
    },
    { endpoint: endpointOota, extractor: (res) => {
        if (!res?.status || !res?.result?.media?.length) return null
        const media = res.result.media[0]
        if (!media?.url) return null
        return { type: media.isVideo ? 'video' : 'image', title: res.result.metadata?.author || null, like: res.result.metadata?.like === -1 ? null : res.result.metadata?.like, views: res.result.metadata?.views || null, duration: res.result.metadata?.duration ? `${Math.round(res.result.metadata.duration)}s` : null, format: media.isVideo ? 'mp4' : 'jpg', url: media.url, thumbnail: res.result.ppc || null }
      }
    },
    { endpoint: endpointDelirius, extractor: (res) => {
        if (!res?.status || !res?.data?.length) return null
        const media = res.data[0]
        if (!media?.url) return null
        return { type: media.type || (media.url.includes('.mp4') ? 'video' : 'image'), format: media.type === 'video' ? 'mp4' : 'jpg', url: media.url }
      }
    },
    { endpoint: endpointZenz, extractor: (res) => {
        if (!res?.status || !res?.result?.url) return null
        return { type: res.result.is_video ? 'video' : 'image', title: res.result.username || null, caption: res.result.caption || null, format: res.result.is_video ? 'mp4' : 'jpg', url: res.result.url, thumbnail: res.result.thumbnail || null }
      }
    },
    // Fallback público, no depende de tus APIs
    { endpoint: `https://api.vkrdownloader.com/api/instagram?url=${encodeURIComponent(url)}`, extractor: (res) => {
        const u = res?.data?.[0]?.url || res?.result?.url || res?.url;
        if (!u) return null
        return { type: u.includes('.mp4') ? 'video' : 'image', format: u.includes('.mp4') ? 'mp4' : 'jpg', url: u }
      }
    },
  ] // Solo se intentan las APIs configuradas: una URL con «undefined» no se pide.
    .filter(({ endpoint }) => typeof endpoint === "string" && endpoint && !endpoint.includes("undefined") && !endpoint.includes("null"));

  for (const { endpoint, extractor } of apis) {
    try {
      const res = await (await fetch(endpoint)).json()
      const result = extractor(res)
      if (result?.url) return result
    } catch { continue }
    await new Promise(r => setTimeout(r, 500))
  }
  // Fallback final: yt-dlp directo
  try {
    const { stdout } = await execFileAsync('yt-dlp', ['-g', '--no-playlist', url], { timeout: 30000 });
    const u = stdout.trim().split('\n')[0];
    if (u && u.startsWith('http')) return { type: 'video', format: 'mp4', url: u };
  } catch {}
  return null
}

async function convertirVideo(url) {
  const res = await fetch(url)
  if (!res.ok) throw new Error('Instagram devolvió ' + res.status + ' al bajar el video.')
  const original = Buffer.from(await res.arrayBuffer())
  if (original.length < 10000) throw new Error('El video bajó vacío o bloqueado.')
  fs.mkdirSync('./tmp', { recursive: true })
  const id = Date.now() + '-' + Math.random().toString(36).slice(2)
  const inp = `./tmp/ig-in-${id}.mp4`
  const out = `./tmp/ig-out-${id}.mp4`
  try {
    fs.writeFileSync(inp, original)
    await execFileAsync('ffmpeg', ['-y', '-i', inp, '-c:v', 'libx264', '-vf', "scale='min(720,iw)':-2", '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-preset', 'veryfast', '-crf', '23', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', out], { timeout: 120000 })
    const convertido = fs.readFileSync(out)
    console.log('[IG] original', original.length, 'convertido', convertido.length)
    return convertido
  } catch (e) {
    console.error('[IG ffmpeg]', e.message)
    return original
  } finally {
    try { fs.unlinkSync(inp) } catch {}
    try { fs.unlinkSync(out) } catch {}
  }
}
