/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
import fetch from 'node-fetch'
import { metadataConYtdlp, descargarVideoYtdlp } from '#lib/play-fuentes'
import { state } from '#lib/theme';
import { createProgress, renderBar } from "#lib/progress";
import { sendAlbum } from "#lib/album";

export default {
  command: ['fb', 'facebook'],
  category: 'downloads',
  description: 'Descargar un video de Facebook.',
  run: async ({ msg, sock, args, usedPrefix, command }) => {
    if (!args.length) {
      return msg.reply(
        `《✧》 Escribe un nombre o enlace de Facebook.\n` +
        `Ejemplo: *${usedPrefix}facebook* Shakira`
      )
    }

    const text = args.join(' ').trim()
    const isUrl = /(?:https?:\/\/)?(?:www\.|m\.|web\.|l\.)?facebook\.com\/[^\s]+|fb\.watch\/[^\s]+/i.test(text)

    // BÚSQUEDA POR NOMBRE CON RELOJ
    if (!isUrl) {
      const query = text
      const prog = createProgress(sock, msg.chat, {
        quoted: msg,
        minGapMs: 1000
      })

      let timer
      let porcentaje = 10

      try {
        prog.start(
          `⏳ BUSCANDO EN FACEBOOK\n\n` +
          `${renderBar(porcentaje, 9)}\n` +
          `▸ Consulta: ${query}\n` +
          `▸ Estado: Conectando con Facebook...`
        )

        timer = setInterval(() => {
          porcentaje = porcentaje >= 90 ? 10 : porcentaje + 10
          prog.update(
            `⏳ BUSCANDO EN FACEBOOK\n\n` +
            `${renderBar(porcentaje, 9)}\n` +
            `▸ Consulta: ${query}\n` +
            `▸ Estado: Buscando videos...`
          )
        }, 1100)

        const response = await fetch(
          `https://gus-api-sioo.onrender.com/v1/fbsearch?q=${encodeURIComponent(query)}`,
          { signal: AbortSignal.timeout(30000) }
        )

        if (!response.ok) throw new Error(`API respondió HTTP ${response.status}`)

        const json = await response.json()
        clearInterval(timer)
        timer = null

        if (!json?.status) {
          throw new Error(json?.error || 'La búsqueda no está disponible.')
        }

        const results = (json?.result?.results || [])
          .filter(item => item.url)
          .slice(0, 5)

        if (!results.length) {
          prog.fail('❌ No se encontraron videos para: ' + query)
          return
        }

        prog.update(
          `✅ RESULTADOS ENCONTRADOS\n\n` +
          `${renderBar(95, 9)}\n` +
          `▸ Consulta: ${query}\n` +
          `▸ Videos encontrados: ${results.length}\n` +
          `▸ Estado: Preparando videos...`
        )

        const medias = []

        for (let i = 0; i < results.length; i++) {
          const item = results[i]

          prog.update(
            `⏳ PREPARANDO VIDEOS\n\n` +
            `${renderBar(Math.min(95, 20 + (i / results.length) * 70), 9)}\n` +
            `▸ Consulta: ${query}\n` +
            `▸ Video: ${i + 1}/${results.length}\n` +
            `▸ Estado: Obteniendo contenido...`
          )

          try {
            const data = await getFacebookMedia(item.url)
            if (!data || data.type !== 'video' || (!data.buffer && !data.url)) continue

            medias.push({
              video: data.buffer || data.url,
              caption:
                `ㅤ۟∩　ׅ　★　ׅ　🅕𝖡 FACEBOOK SEARCH\n\n` +
                `𖣣ֶㅤ֯⌗ ☆ ⬭ *Título:* ${item.title || data.title || 'Sin título'}\n` +
                `𖣣ֶㅤ֯⌗ ☆ ⬭ *Autor:* ${item.author || 'Desconocido'}\n` +
                `𖣣ֶㅤ֯⌗ ☆ ⬭ *Duración:* ${item.duration || data.duration || 'N/A'}\n` +
                `𖣣ֶㅤ֯⌗ ☆ ⬭ *Enlace:* ${item.url}`
            })
          } catch (e) {
            console.log('[FB búsqueda] Video no disponible:', e.message)
          }
        }

        if (!medias.length) {
          prog.fail('❌ No se pudieron descargar los videos encontrados.')
          return
        }

        if (medias.length >= 2) {
          const album = await sendAlbum(sock, msg.chat, medias, {
            quoted: msg
          })

          if (album?.sent) {
            prog.finish(
              `✅ BÚSQUEDA COMPLETADA\n\n` +
              `${renderBar(100, 9)}\n` +
              `▸ Consulta: ${query}\n` +
              `▸ Videos enviados: ${album.enviados || medias.length}\n` +
              `▸ Estado: Completado`
            )
            return
          }

          console.log('[FB] Álbum falló; enviando por separado:', album?.error)
        }

        for (const item of medias) {
          await sock.sendMessage(
            msg.chat,
            { video: item.video, caption: item.caption, mimetype: 'video/mp4' },
            { quoted: msg }
          )
        }

        prog.finish(
          `✅ BÚSQUEDA COMPLETADA\n\n` +
          `${renderBar(100, 9)}\n` +
          `▸ Consulta: ${query}\n` +
          `▸ Videos enviados: ${medias.length}\n` +
          `▸ Estado: Completado`
        )

      } catch (e) {
        if (timer) clearInterval(timer)
        console.log('[FB] Error buscando por nombre:', e)
        prog.fail(`❌ ERROR EN LA BÚSQUEDA\n\n${e.message || 'No se pudo buscar.'}`)
      }

      return
    }

    // DESCARGA DIRECTA: SE CONSERVA EL FUNCIONAMIENTO ANTERIOR
    const url = text.match(RE_URL)?.[0]
    if (!url) return msg.reply('《✧》 No se pudo extraer el enlace.')

    try {
      const data = await getFacebookMedia(url)
      if (!data) return msg.reply('《✧》 No se pudo obtener el contenido.\nSi el Reel es privado o pide login en Facebook, ningún bot lo puede bajar sin cookies. Probá con un Reel público.')

      const caption = `ㅤ۟∩　ׅ　★　ׅ　🅕𝖡 🅓ownload　ׄᰙ　\n\n${data.title ? `𖣣ֶㅤ֯⌗ ☆  ׄ ⬭ *Titulo* › ${data.title}\n` : ''}${data.resolution ? `𖣣ֶㅤ֯⌗ ☆  ׄ ⬭ *Resolución* › ${data.resolution}\n` : ''}${data.format ? `𖣣ֶㅤ֯⌗ ☆  ׄ ⬭ *Formato* › ${data.format}\n` : ''}${data.duration ? `𖣣ֶㅤ֯⌗ ☆  ׄ ⬭ *Duración* › ${data.duration}\n` : ''}𖣣ֶㅤ֯⌗ ☆  ׄ ⬭ *Enlace* › ${url}`

      if (data.type === 'video') {
        const media = data.buffer ? { video: data.buffer } : { video: { url: data.url } }
        await sock.sendMessage(msg.chat, { ...media, caption, mimetype: 'video/mp4', fileName: 'fb.mp4' }, { quoted: msg })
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

const mmss = s => {
  const n = Number(s)
  if (!Number.isFinite(n) || n <= 0) return null
  const m = Math.floor(n / 60), r = Math.round(n % 60)
  return `${m}:${String(r).padStart(2, '0')}`
}

const RE_URL = /(?:https?:\/\/)?(?:www\.|m\.|web\.|l\.)?facebook\.com\/[^\s<>"']+|fb\.watch\/[^\s<>"']+/i
const RE_ID = /\/reel\/(\d+)|[?&]v=(\d+)|\/videos\/(\d+)/
const RE_SHORT = /\/share\/(?:v|r|p)\/|fb\.watch\//

const HDR = {
  accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
  'accept-language': 'es-ES,es;q=0.9,en;q=0.8',
  'cache-control': 'no-cache',
  pragma: 'no-cache',
  'sec-fetch-dest': 'document',
  'sec-fetch-mode': 'navigate',
  'sec-fetch-site': 'none',
  'sec-fetch-user': '?1',
  'upgrade-insecure-requests': '1',
  'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36'
}

const fb = async (url, { headers = {}, timeout = 45e3, binary = false } = {}) => {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeout)

  try {
    const res = await fetch(url, {
      redirect: 'follow',
      headers: { ...HDR, ...headers },
      signal: controller.signal
    })

    const body = binary ? Buffer.from(await res.arrayBuffer()) : await res.text()
    return { status: res.status, url: res.url, body }
  } finally {
    clearTimeout(timer)
  }
}

const reelPage = id => `https://www.facebook.com/reel/${id}`
const reelId = u => (u.match(RE_ID) || []).slice(1).find(Boolean)

const unesc = s => String(s || '')
  .replace(/\\u([0-9a-f]{4})/gi, (_, h) => String.fromCharCode(parseInt(h, 16)))
  .replace(/\\\//g, '/')

const decodeHtml = s => String(s || '')
  .replace(/&amp;/g, '&')
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
  .replace(/&quot;/g, '"')
  .replace(/&#39;/g, "'")
  .replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>')
  .replace(/&nbsp;/g, ' ')
  .trim()

const parseNum = v => {
  if (v == null || v === '') return null
  const n = parseFloat(String(v).replace(/[^\d.,KMB]/gi, '').replace(',', '.'))
  if (Number.isNaN(n)) return null
  const u = String(v).toUpperCase()
  if (/K|MIL/.test(u)) return Math.round(n * 1e3)
  if (/M/.test(u)) return Math.round(n * 1e6)
  return Math.round(n)
}

const fromTitle = (t, k) => parseNum(t?.match(new RegExp(`([\\d.,]+)\\s*(mil|k|m)?\\s*${k}`, 'i'))?.[0])
const beforePost = (h, pid, re) => h.match(new RegExp(`${re.source}[\\s\\S]{0,8000}?"post_id":"${pid}"`))?.[1]

function parseStats(h, id) {
  const ogT = h.match(/property="og:title" content="([^"]+)"/i)?.[1]
  const ogD = h.match(/property="og:description" content="([^"]+)"/i)?.[1]
  const pid = h.match(new RegExp(`"video":\\{"id":"${id}"[\\s\\S]{0,12000}?"post_id":"(\\d+)"`))?.[1]
    || h.match(/"post_id":"(\d+)"/)?.[1]
  const last = ogT?.split('|').pop()?.trim()

  const s = {
    reelId: id,
    url: reelPage(id),
    description: decodeHtml(ogD || (last && !/views|reproducciones|reactions|reacciones/i.test(last) ? last : null)),
    views: +(h.match(/"(?:play|video_view|view)_count":(\d+)/)?.[1] || '') || fromTitle(ogT, 'reproducciones|views?'),
    reactions: pid ? +(beforePost(h, pid, /"unified_reactors":\{"count":(\d+)/) || '') : null,
    comments: pid ? +(beforePost(h, pid, /"total_comment_count":(\d+)/) || '') : null,
    shares: pid ? parseNum(beforePost(h, pid, /"share_count_reduced":"([^"]+)"/)) : null,
    ownerId: h.match(new RegExp(`facebook\\.com/(\\d+)/videos/[^"']*${id}`))?.[1],
  }

  if (!s.reactions) s.reactions = fromTitle(ogT, 'reacciones|reactions?')
  if (!s.views) s.views = fromTitle(ogT, 'reproducciones|views?')
  return s
}

function parseVideo(h, id) {
  const c = h.includes(`"id":"${id}"`)
    ? h.slice(h.indexOf(`"id":"${id}"`), h.indexOf(`"id":"${id}"`) + 25e3)
    : h

  const m = re => (c.match(re) || h.match(re))?.[1]

  return decodeHtml(unesc(
    m(/"browser_native_hd_url":"((?:\\.|[^"\\])+)"/) ||
    m(/"browser_native_sd_url":"((?:\\.|[^"\\])+)"/) ||
    ''
  ))
}

async function getReel(text) {
  const raw = String(text || '').trim()
  const link = (raw.match(RE_URL)?.[0] || raw.split(/\s+/)[0])?.replace(/[.,;:!?)]+$/g, '')
  if (!link) return null

  const source = link.startsWith('http') ? link : `https://${link}`
  let id = reelId(source)
  let html
  let lastError

  if (!id && RE_SHORT.test(source)) {
    try {
      const r = await fb(source)
      id = reelId(r.url) || r.body.match(/\/reel\/(\d+)/)?.[1]
      html = r.body
    } catch (e) {
      lastError = e
    }

    if (!id) return null
  }

  if (!id) return null

  const url = reelPage(id)

  const pages = [...new Set([
    source,
    url,
    `https://m.facebook.com/reel/${id}`,
    `https://web.facebook.com/reel/${id}`,
    `https://www.facebook.com/watch/?v=${id}`,
    `https://m.facebook.com/watch/?v=${id}`
  ])]

  if (!html || !parseVideo(html, id)) {
    html = null

    for (const page of pages) {
      try {
        const r = await fb(page)

        if (/login|two_step_verification/i.test(r.url)) {
          lastError = new Error('Reel privado o requiere login')
          continue
        }

        if (
          r.body &&
          (
            r.status === 200 ||
            r.body.includes(`"id":"${id}"`) ||
            r.body.includes('browser_native_hd_url') ||
            r.body.includes('browser_native_sd_url')
          )
        ) {
          html = r.body
          break
        }

        lastError = new Error(`HTTP ${r.status}`)
      } catch (e) {
        lastError = e
      }
    }
  }

  if (!html) throw lastError || new Error('No se pudo abrir el reel')

  const stats = parseStats(html, id)
  stats.sourceUrl = source !== url ? source : undefined
  stats.videoUrl = parseVideo(html, id)

  return stats
}

async function resolveShare(url) {
  if (!/\/share\//.test(url) && !/fb\.watch/.test(url)) return url;
  try {
    const r = await fb(url);
    const id = reelId(r.url) || r.body.match(/\/reel\/(\d+)/)?.[1] || r.body.match(/"video_id":"(\d+)"/)?.[1];
    if (id) return reelPage(id);
    const m = r.body.match(/property="og:url" content="([^"]+)"/i)?.[1];
    if (m) return m;
  } catch(e) { console.log('[FB share resolve fallo]', e.message); }
  return url;
}

async function tryApi(url) {
  const apis = [
    `https://api.vreden.my.id/api/fbdl?url=${encodeURIComponent(url)}`,
    `https://api.davidcyriltech.my.id/download/facebook?url=${encodeURIComponent(url)}`,
    `https://api.ryzendesu.vip/api/downloader/fbdl?url=${encodeURIComponent(url)}`,
    `https://api.agatz.xyz/api/fbdl?url=${encodeURIComponent(url)}`,
    `https://api.itsrose.rest/downloader/fbdl?url=${encodeURIComponent(url)}`,
    `https://api.siputzx.my.id/api/d/facebook?url=${encodeURIComponent(url)}`,
    `https://api.neoxr.eu/api/fbdl?url=${encodeURIComponent(url)}`,
    `https://api.alyachan.dev/api/fbdl?url=${encodeURIComponent(url)}`
  ];
  for (const api of apis) {
    try {
      const r = await fetch(api, { headers: { 'user-agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(20000) });
      const j = await r.json().catch(() => null);
      if (!j) continue;
      const s = JSON.stringify(j);
      // buscar cualquier mp4 / fbcdn
      const allUrls = s.match(/https?:\/\/[^\s"\\]+/g) || [];
      const m = allUrls.filter(u => u.includes('.mp4') || u.includes('fbcdn') || u.includes('video'));
      const cand = j?.result?.url?.[0]?.url || j?.result?.url || j?.data?.url || j?.result?.[0]?.url || j?.url || j?.data?.[0]?.url || j?.result?.hd_url || j?.result?.sd_url || j?.data?.hd_url || j?.result?.download || j?.data?.download;
      const videoUrl = typeof cand === 'string' ? cand : (m.length ? decodeURIComponent(m[0].replace(/\\/g,'')) : null);
      if (videoUrl && videoUrl.startsWith('http')) {
        return { type: 'video', title: j?.result?.title || j?.data?.title || 'Facebook Video', resolution: 'HD', format: 'mp4', url: videoUrl, thumbnail: null, duration: null };
      }
    } catch {}
  }
  return null;
}

async function getFacebookMedia(url) {
  // ── 1. yt-dlp: metadata + archivo. La fuente que mejor aguanta. ──
  try {
    const meta = await metadataConYtdlp(url)
    if (meta) {
      const descarga = await descargarVideoYtdlp(meta.webpage_url || url)
      if (descarga?.buffer?.length > 20 * 1024) {
        return {
          type: 'video',
          title: meta.title || 'Facebook Video',
          resolution: descarga.calidad || '720p',
          format: 'mp4',
          duration: mmss(meta.duration),
          buffer: descarga.buffer,
          url: null
        }
      }
    }
  } catch (e) {
    console.log('[FB] yt-dlp falló, probando scraper:', e.message)
  }

  // ── 2. Scraper propio (sirve cuando yt-dlp se atasca) ──
  const resolved = await resolveShare(url);
  if (resolved !== url) console.log('[FB] share resuelto ->', resolved);
  try {
    const target = await getReel(resolved);
    if (target?.videoUrl) return { type: 'video', title: decodeHtml(target.description || 'Facebook Video'), resolution: 'HD', format: 'mp4', url: target.videoUrl, thumbnail: null, duration: null };
  } catch (e) { console.log('[FB scraper fallo]', e.message); }
  // Fallback APIs: probar con resuelto y con original
  for (const u of [...new Set([resolved, url])]) {
    const apiRes = await tryApi(u);
    if (apiRes) return apiRes;
  }
  return null;
}