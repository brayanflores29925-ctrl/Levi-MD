/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
import log from "#logger";
import fetch from 'node-fetch'
import { metadataConYtdlp, descargarVideoYtdlp } from '#lib/play-fuentes'
import { createProgress, renderBar } from "#lib/progress";
import { sendAlbum } from "#lib/album";

const MAX_REINTENTOS = 3
const ESPERA_BASE_MS = 1500
const dormir = ms => new Promise(r => setTimeout(r, ms))

async function fetchJson(url, opciones = {}, intentos = MAX_REINTENTOS) {
  let ultimoError
  for (let intento = 1; intento <= intentos; intento++) {
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), 25000)
    try {
      const res = await fetch(url, {
        ...opciones,
        signal: ctrl.signal,
        headers: {
          'user-agent': 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36',
          'accept': 'application/json',
          'referer': 'https://www.tikwm.com/',
          ...(opciones.headers || {})
        }
      })
      clearTimeout(timer)
      if (!res.ok) throw new Error('HTTP ' + res.status)
      return await res.json()
    } catch (e) {
      ultimoError = e
      log.info(`[tiktok] ⚠️ Intento ${intento} falló: ${e.message}`)
      clearTimeout(timer)
      if (intento < intentos) await dormir(ESPERA_BASE_MS * intento)
    }
  }
  throw ultimoError || new Error('Fallaron todos los intentos')
}

async function fetchBuffer(url, intentos = 2) {
  let ultimoError
  for (let i = 1; i <= intentos; i++) {
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), 30000)
    try {
      const res = await fetch(url, {
        signal: ctrl.signal,
        headers: {
          'user-agent': 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/120',
          'referer': 'https://www.tikwm.com/'
        }
      })
      clearTimeout(timer)
      if (!res.ok) throw new Error('HTTP ' + res.status)
      return Buffer.from(await res.arrayBuffer())
    } catch (e) {
      ultimoError = e
      clearTimeout(timer)
      if (i < intentos) await dormir(1000 * i)
    }
  }
  throw ultimoError
}

export default {
  command: ['tiktok', 'tt'],
  category: 'downloads',
  description: 'Descargar un video de TikTok.',
  run: async ({ msg, sock, args, usedPrefix, command }) => {
    if (!args.length) {
      return msg.reply(
        `《✧》 Por favor, ingresa un enlace de TikTok.\n` +
        `Ejemplo: *${usedPrefix}tiktok* https://vt.tiktok.com/xxxxx`
      )
    }
    const text = args.join(' ').trim()
    const isUrl = /(?:https?:?\/{2})?(?:w{3}|vm|vt|t)?\.?tiktok\.com\/[^\s&]+/i.test(text)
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
          `⏳ BUSCANDO EN TIKTOK\\n\\n` +
          `${renderBar(porcentaje, 9)}\\n` +
          `▸ Consulta: ${query}\\n` +
          `▸ Estado: Conectando con TikTok...`
        )

        timer = setInterval(() => {
          porcentaje = porcentaje >= 90 ? 10 : porcentaje + 10
          prog.update(
            `⏳ BUSCANDO EN TIKTOK\\n\\n` +
            `${renderBar(porcentaje, 9)}\\n` +
            `▸ Consulta: ${query}\\n` +
            `▸ Estado: Buscando videos...`
          )
        }, 1100)

        const json = await fetchJson(
          `https://gus-api-sioo.onrender.com/v1/ttsearch?q=${encodeURIComponent(query)}`
        )

        clearInterval(timer)
        timer = null

        if (!json?.status) {
          throw new Error(json?.error || 'La búsqueda no está disponible.')
        }

        const results = (json?.result?.results || [])
          .filter(item => item.video_url)
          .slice(0, 5)

        if (!results.length) {
          prog.fail('❌ No se encontraron videos para: ' + query)
          return
        }

        prog.update(
          `✅ RESULTADOS ENCONTRADOS\\n\\n` +
          `${renderBar(95, 9)}\\n` +
          `▸ Consulta: ${query}\\n` +
          `▸ Videos: ${results.length}\\n` +
          `▸ Estado: Preparando envío...`
        )

        const medias = results.map(item => ({
          video: item.video_url,
          caption:
            `ㅤ۟∩　ׅ　★ ໌　ׅ　🎵 TIKTOK SEARCH\\n\\n` +
            `𖣣ֶㅤ֯⌗ ✿ ⬭ *Título:* ${item.title || 'Sin título'}\\n` +
            `𖣣ֶㅤ֯⌗ ★ ⬭ *Autor:* ${item.author_name || item.author || 'Desconocido'}\\n` +
            `𖣣ֶㅤ֯⌗ ❖ ⬭ *Duración:* ${Math.floor(Number(item.duration || 0) / 60)}:${String(Number(item.duration || 0) % 60).padStart(2, '0')}\\n` +
            `𖣣ֶㅤ֯⌗ ♡ ⬭ *Likes:* ${Number(item.diggs || 0).toLocaleString('es-HN')}\\n` +
            `𖣣ֶㅤ֯⌗ ❒ ⬭ *Vistas:* ${Number(item.plays || 0).toLocaleString('es-HN')}\\n` +
            `𖣣ֶㅤ֯⌗ ☄︎ ⬭ *Enlace:* ${item.url || 'No disponible'}`
        }))

        if (medias.length >= 2) {
          const album = await sendAlbum(sock, msg.chat, medias, {
            quoted: msg
          })

          if (album?.sent) {
            prog.finish(
              `✅ BÚSQUEDA COMPLETADA\\n\\n` +
              `${renderBar(100, 9)}\\n` +
              `▸ Consulta: ${query}\\n` +
              `▸ Videos enviados: ${album.enviados || medias.length}\\n` +
              `▸ Estado: Completado`
            )
            return
          }

          log.info('[tiktok] Álbum falló; enviando videos por separado:', album?.error)
        }

        for (const item of medias) {
          await sock.sendMessage(
            msg.chat,
            { video: { url: item.video.url }, caption: item.caption },
            { quoted: msg }
          )
        }

        prog.finish(
          `✅ BÚSQUEDA COMPLETADA\\n\\n` +
          `${renderBar(100, 9)}\\n` +
          `▸ Consulta: ${query}\\n` +
          `▸ Videos enviados: ${medias.length}\\n` +
          `▸ Estado: Completado`
        )

      } catch (e) {
        if (timer) clearInterval(timer)
        log.error('[tiktok] error buscando por nombre:', e)
        prog.fail(`❌ ERROR EN LA BÚSQUEDA\\n\\n${e.message || 'No se pudo buscar.'}`)
      }

      return
    }

    // Extraer URL limpia (si es vm.tiktok.com o vt.tiktok.com seguir redirect)
    let url = text.match(/(?:https?:\/\/)?(?:vm|vt|www|t)\.?tiktok\.com\/[^\s&]+/i)?.[0]
    if (!url) return msg.reply('《✧》 No se pudo extraer el enlace.')
    if (!/^https?:\/\//.test(url)) url = 'https://' + url.replace(/^\/+/, '')

    try {
      await msg.react('🕒')

      // ── 1. yt-dlp: no depende de tikwm y entrega el archivo ──
      try {
        const meta = await metadataConYtdlp(url)
        if (meta) {
          const descarga = await descargarVideoYtdlp(url)
          if (descarga?.buffer?.length > 20 * 1024) {
            const caption = `ㅤ۟∩　ׅ　★ ໌　ׅ　🅣𝗂𝗄𝖳𝗈𝗄 🅓ownload　ׄᰙ\n\n` +
              `𖣣ֶㅤ֯⌗ ✎  ׄ ⬭ *Título:* ${meta.title || 'Sin título'}\n` +
              `𖣣ֶㅤ֯⌗ ⴵ  ׄ ⬭ *Duración:* ${meta.duration ? meta.duration + 's' : 'N/A'}\n` +
              `𖣣ֶㅤ֯⌗ ☆  ׄ ⬭ *Fuente:* yt-dlp`
            try {
              if (meta.thumbnail) await sock.sendMessage(msg.chat, { image: { url: meta.thumbnail }, caption }, { quoted: msg })
              else await msg.reply(caption)
            } catch { await msg.reply(caption) }
            await sock.sendMessage(msg.chat, {
              video: descarga.buffer,
              mimetype: 'video/mp4',
              fileName: `tiktok_${Date.now()}.mp4`
            }, { quoted: msg })
            await msg.react('✔️')
            return
          }
        }
      } catch (e) {
        log.info('[tiktok] yt-dlp no pudo, se intenta tikwm:', e.message)
      }

      // ── 2. tikwm.com — sin API key; cover, play, hdplay, music, stats ──
      const apiUrl = `https://www.tikwm.com/api/?url=${encodeURIComponent(url)}&hd=1`
      const json = await fetchJson(apiUrl)
      if (json.code !== 0 || !json.data) {
        throw new Error(json.msg || 'No se pudo obtener el video')
      }
      const d = json.data
      const videoUrl = d.hdplay || d.play || d.wmplay
      if (!videoUrl) throw new Error('No hay enlace de video')

      const author = d.author || {}
      const stats = {
        likes: d.digg_count || 0,
        comments: d.comment_count || 0,
        shares: d.share_count || 0,
        views: d.play_count || 0
      }
      const caption =
        `ㅤ۟∩　ׅ　★ ໌　ׅ　🅣𝗂𝗄𝖳𝗈𝗄 🅓ownload　ׄᰙ\n\n` +
        `𖣣ֶㅤ֯⌗ ✎  ׄ ⬭ *Título:* ${d.title || 'Sin título'}\n` +
        `𖣣ֶㅤ֯⌗ ꕥ  ׄ ⬭ *Autor:* ${author.nickname || author.unique_id || 'Desconocido'}${author.unique_id ? ' @' + author.unique_id : ''}\n` +
        `𖣣ֶㅤ֯⌗ ⴵ  ׄ ⬭ *Duración:* ${d.duration ? d.duration + 's' : 'N/A'}\n` +
        `𖣣ֶㅤ֯⌗ ❖  ׄ ⬭ *Likes:* ${Number(stats.likes).toLocaleString()}\n` +
        `𖣣ֶㅤ֯⌗ ❀  ׄ ⬭ *Comentarios:* ${Number(stats.comments).toLocaleString()}\n` +
        `𖣣ֶㅤ֯⌗ ✿  ׄ ⬭ *Vistas:* ${Number(stats.views).toLocaleString()}\n` +
        `𖣣ֶㅤ֯⌗ ☆  ׄ ⬭ *Compartidos:* ${Number(stats.shares).toLocaleString()}\n` +
        `𖣣ֶㅤ֯⌗ ❒  ׄ ⬭ *Sonido:* ${d.music_info?.title || 'audio original'}`.trim()

      // Enviar miniatura con info SI la cover es accesible; si no, enviar solo el caption
      const coverSent = await (async () => {
        if (!d.cover) return false
        try {
          const coverBuf = await fetchBuffer(d.cover)
          if (!coverBuf || coverBuf.length < 200) return false
          await sock.sendMessage(msg.chat, {
            image: coverBuf,
            caption
          }, { quoted: msg })
          return true
        } catch (e) {
          log.info('[tiktok] cover falló, enviando sin miniatura:', e.message)
          return false
        }
      })()
      if (!coverSent) await msg.reply(caption)

      // Enviar video con Buffer (descargamos a buffer para evitar links firmados que expiren)
      const videoBuf = await fetchBuffer(videoUrl)
      if (videoBuf && videoBuf.length > 1024) {
        await sock.sendMessage(msg.chat, {
          video: videoBuf,
          mimetype: 'video/mp4',
          fileName: `tiktok_${d.id || Date.now()}.mp4`
        }, { quoted: msg })
      } else {
        // Fallback: enviar por URL si la descarga a buffer falló
        await sock.sendMessage(msg.chat, {
          video: { url: videoUrl },
          mimetype: 'video/mp4',
          caption: '⚠️ Video enviado por enlace directo (calidad puede variar).'
        }, { quoted: msg })
      }

      // Enviar audio/música si existe
      if (d.music) {
        try {
          const audioBuf = await fetchBuffer(d.music)
          if (audioBuf && audioBuf.length > 1024) {
            await sock.sendMessage(msg.chat, {
              audio: audioBuf,
              mimetype: 'audio/mpeg',
              fileName: sanitize(d.music_info?.title || 'tiktok_audio') + '.mp3'
            }, { quoted: msg })
          }
        } catch (e) {
          log.info('[tiktok] audio falló:', e.message)
        }
      }

      await msg.react('✔️')
    } catch (e) {
      log.error('[tiktok] error:', e)
      await msg.react('✖️')
      await msg.reply(
        `> Error al descargar de TikTok después de ${MAX_REINTENTOS} intentos: ${e?.message || 'error desconocido'}\n` +
        `> Verifica que el enlace sea público y no haya sido eliminado, e intenta de nuevo.`
      )
    }
  }
}

function sanitize(s = 'audio') {
  return String(s).replace(/[\\/:*?"<>|]/g, '').replace(/\s+/g, ' ').trim().slice(0, 80) || 'audio'
}
