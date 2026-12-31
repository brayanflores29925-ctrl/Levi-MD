/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
import axios from 'axios';
import path from 'path';
import { lookup } from 'mime-types';
import * as cheerio from 'cheerio';
import { sendFicha, enlace, copiar } from '#lib/ui-kit';
import { state } from '#lib/theme';
import { createProgress, renderBar } from '#lib/progress';

export default {
  command: ['mediafire', 'mf'],
  category: 'downloads',
  description: 'Descargar un archivo de MediaFire.',
  run: async ({ msg, sock, text }) => {
    if (!text) return msg.reply('《✧》 Por favor, ingresa el enlace de Mediafire.')

    let scraped = null
    const inicio = Date.now()
    const prog = createProgress(sock, msg.chat, {
      quoted: msg,
      minGapMs: 1000
    })

    const tiempo = () => {
      const s = Math.floor((Date.now() - inicio) / 1000)
      return `${Math.floor(s / 60)}m ${s % 60}s`
    }

    const actualizar = (titulo, pct, detalle = '') =>
      prog.update(`*${titulo}*\n${renderBar(pct, 9)}\n> ${detalle}\n> ⏱️ ${tiempo()}`)

    try {
      if (!/^https?:\/\/(www\.)?mediafire\.com\/.+/i.test(text)) {
        return msg.reply('《✧》 Por favor, ingresa un enlace válido de Mediafire.')
      }

      await prog.start(
        `*🔎 BUSCANDO EN MEDIAFIRE*\n${renderBar(5, 9)}\n> Analizando el enlace...\n> ⏱️ 0m 0s`
      )

      scraped = await mediafireDl(text)

      if (!scraped?.downloadLink) {
        throw new Error('No se pudo obtener el archivo.')
      }

      const title = (scraped.filename || 'archivo').trim()
      const ext = path.extname(title) || (scraped.type ? `.${scraped.type}` : '')
      const tipo = lookup(ext.toLowerCase()) || 'application/octet-stream'

      await actualizar('📦 ARCHIVO ENCONTRADO', 55, title)

      let info = `✰ ᩧ　𓈒　ׄ　𝖬𝖾𝖽𝗂𝖺𝖥𝗂𝗋𝖾　ׅ　✿\n\n`
      info += `ׄ ﹙ׅ✿﹚ּ *Nombre* › ${title}\n`
      info += `ׄ ﹙ׅ✿﹚ּ *Tipo* › ${tipo}\n`
      if (scraped.size) info += `ׄ ﹙ׅ✿﹚ּ *Peso* › ${scraped.size}\n`
      if (scraped.uploaded) info += `ׄ ﹙ׅ✿﹚ּ *Subido* › ${scraped.uploaded}\n`

      if (scraped.sinDirecto || (scraped.sizeBytes || 0) > 100 * 1024 * 1024) {
        await prog.finish(
          `*⚠️ ARCHIVO DETECTADO*\n${renderBar(100, 9)}\n> 📁 ${title}\n> 📦 ${scraped.size || 'Tamaño no disponible'}\n> ⏱️ ${tiempo()}`
        )

        return sendFicha(sock, msg.chat, {
          titulo: 'MediaFire - Link directo no disponible',
          filas: [
            ['Nombre', title],
            ['Peso', scraped.size || '-'],
            ['Nota', 'Archivo demasiado pesado para enviarlo por WhatsApp.']
          ],
          nota: scraped.sinDirecto
            ? 'MediaFire no autorizó la descarga directa. Abre la página original para descargar el archivo.'
            : 'El archivo supera el límite de envío de WhatsApp. Descárgalo desde MediaFire.',
          botones: [
            enlace('⬇️ Abrir en MediaFire', scraped.pageUrl || text),
            copiar('📋 Copiar enlace', scraped.pageUrl || text)
          ],
          quoted: msg.full || msg,
        })
      }

      await actualizar('📥 DESCARGANDO ARCHIVO', 75, title)

      const descarga = await axios.get(scraped.downloadLink, {
        responseType: 'arraybuffer',
        timeout: 300000,
        maxContentLength: 110 * 1024 * 1024,
        maxBodyLength: 110 * 1024 * 1024,
        headers: { 'User-Agent': UA, 'Referer': 'https://www.mediafire.com/' }
      })

      const buffer = Buffer.from(descarga.data)
      if (buffer.length < 1000) throw new Error('MediaFire devolvió un archivo vacío.')

      await actualizar('📤 ENVIANDO A WHATSAPP', 90, title)

      await sock.sendMessage(
        msg.chat,
        { document: buffer, mimetype: tipo, fileName: title, caption: info, mentions: [msg.sender] },
        { quoted: msg }
      )

      await prog.finish(
        `*✅ DESCARGA COMPLETADA*\n${renderBar(100, 9)}\n> 📁 ${title}\n> ⏱️ Tiempo total: ${tiempo()}`
      )
      await msg.react('✅').catch(() => {})

    } catch (e) {
      await prog.fail(e?.message || 'No se pudo descargar el archivo.').catch(() => {})

      const directo = typeof scraped?.downloadLink === 'string' ? scraped.downloadLink : ''
      const original = scraped?.pageUrl || text

      if (directo) {
        return sendFicha(sock, msg.chat, {
          titulo: 'No se pudo adjuntar el archivo',
          filas: [['Motivo', e?.message || 'Error al subirlo a WhatsApp']],
          nota: 'Puedes abrir el archivo desde MediaFire.',
          botones: [
            enlace('⬇️ Abrir MediaFire', original),
            copiar('📋 Copiar enlace', directo)
          ],
          quoted: msg.full || msg,
        })
      }

      await msg.react('❌').catch(() => {})
      return msg.reply(state('error', { detail: e?.message }))
    }
  },
}

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
function cleanText(x) {
  return String(x || '').replace(/\s+/g, ' ').trim()
}

function normalizeUrl(u) {
  const s = cleanText(u)
  if (!s) return null
  if (/^https?:\/\//i.test(s)) return s
  if (s.startsWith('//')) return 'https:' + s
  if (s.startsWith('/')) return 'https://www.mediafire.com' + s
  return s
}

function pickFilename($) {
  let filename = cleanText($('.intro .filename').text())
  if (!filename) filename = cleanText($('meta[property="og:title"]').attr('content'))
  if (!filename) filename = cleanText($('title').text())
  return filename || null
}

function pickFiletypeText($) {
  const t = cleanText($('.filetype').text())
  return t || null
}

function pickTypeFromFilename(name) {
  if (!name) return null
  const m = String(name).match(/\.([a-z0-9]{1,10})$/i)
  return m?.[1]?.toLowerCase() || null
}

function pickDetails($) {
  let size = null
  let uploaded = null
  $('ul.details li').each((_, el) => {
    const text = cleanText($(el).text())
    if (!size && /File size:/i.test(text)) size = cleanText($(el).find('span').text()) || null
    if (!uploaded && /Uploaded:/i.test(text)) uploaded = cleanText($(el).find('span').text()) || null
  })
  return { size, uploaded }
}



async function mediafireDl(url, timeout = 45000) {
  const mediafireUrl = cleanText(url)
  if (!mediafireUrl) throw new Error('URL requerida')

  const m = mediafireUrl.match(/\/file\/([a-zA-Z0-9]+)/)
  const quickKey = m?.[1]
  if (!quickKey) throw new Error('No se pudo sacar el ID del link')

  const headers = {
    'User-Agent': UA,
    'Accept': 'application/json',
    'Referer': 'https://www.mediafire.com/'
  }

  // 1. API alternativa de Gus
  try {
    const gus = await axios.get(
      'https://gus-api-sioo.onrender.com/api/download/mediafire',
      {
        params: { url: mediafireUrl },
        timeout,
        headers,
        validateStatus: () => true
      }
    )

    const r = gus.data?.result
    if (gus.data?.status && r?.url) {
      return {
        downloadLink: r.url,
        pageUrl: mediafireUrl,
        filename: r.filename || r.title || 'archivo',
        filetype: null,
        size: r.size || null,
        uploaded: null,
        type: r.extension || pickTypeFromFilename(r.filename),
        sinDirecto: false,
        sizeBytes: Number(r.size_bytes || 0)
      }
    }
  } catch (e) {
    console.log('[mf] Gus:', e.message)
  }

  // 2. API oficial: información y enlaces
  try {
    const infoRes = await axios.get(
      'https://www.mediafire.com/api/1.5/file/get_info.php',
      {
        params: {
          quick_key: quickKey,
          response_format: 'json'
        },
        timeout,
        headers,
        validateStatus: () => true
      }
    )

    const info = infoRes.data?.response?.file_info

    if (info?.filename) {
      let direct = null
      let normal = null

      for (const linkType of ['direct_download', 'normal_download']) {
        try {
          const linkRes = await axios.get(
            'https://www.mediafire.com/api/1.5/file/get_links.php',
            {
              params: {
                quick_key: quickKey,
                link_type: linkType,
                response_format: 'json'
              },
              timeout,
              headers,
              validateStatus: () => true
            }
          )

          const links = linkRes.data?.response?.links || []

          for (const item of links) {
            if (item?.direct_download) direct ||= item.direct_download
            if (item?.normal_download) normal ||= item.normal_download

            if (item?.direct_download_error === '45') {
              console.log('[mf] Error 45: MediaFire no autoriza enlace directo; se conserva el enlace normal.')
            }
          }
        } catch (e) {
          console.log('[mf] get_links:', e.message)
        }
      }

      const sizeBytes = Number(info.size || 0)

      return {
        downloadLink: direct || normal || mediafireUrl,
        pageUrl: mediafireUrl,
        filename: info.filename,
        filetype: null,
        size: sizeBytes
          ? (sizeBytes / 1024 / 1024).toFixed(2) + ' MB'
          : null,
        uploaded: info.created || null,
        type: pickTypeFromFilename(info.filename),
        sinDirecto: !direct,
        sizeBytes
      }
    }
  } catch (e) {
    console.log('[mf] API oficial:', e.message)
  }

  // 3. Scraping de la página original
  const res = await axios.get(mediafireUrl, {
    timeout,
    maxRedirects: 5,
    headers: {
      'User-Agent': UA,
      'Accept-Language': 'en-US,en;q=0.9',
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Referer': 'https://www.mediafire.com/',
      'Cache-Control': 'no-cache'
    },
    validateStatus: () => true
  })

  if (res.status === 404) {
    throw new Error('El archivo no existe o MediaFire lo eliminó (HTTP 404).')
  }

  if (res.status === 403) {
    throw new Error('MediaFire rechazó la solicitud (HTTP 403).')
  }

  if (res.status < 200 || res.status >= 400) {
    throw new Error(`MediaFire HTTP ${res.status}`)
  }

  const html = String(res.data || '')
  const $ = cheerio.load(html)

  let downloadLinkRaw =
    $('#downloadButton').attr('href') ||
    $('a#downloadButton').attr('href') ||
    null

  if (!downloadLinkRaw) {
    const patterns = [
      /"download_url"\s*:\s*"([^"]+)"/i,
      /"downloadUrl"\s*:\s*"([^"]+)"/i,
      /window\.downloadUrl\s*=\s*"([^"]+)"/i
    ]

    for (const pattern of patterns) {
      const found = html.match(pattern)
      if (found?.[1]) {
        downloadLinkRaw = found[1].replace(/\\\//g, '/')
        break
      }
    }
  }

  const downloadLink = normalizeUrl(downloadLinkRaw)
  const filename = pickFilename($)
  const filetype = pickFiletypeText($)
  const { size, uploaded } = pickDetails($)
  const type = pickTypeFromFilename(filename) ||
    (filetype ? cleanText(filetype).toLowerCase() : null)

  if (!downloadLink) {
    throw new Error('No se encontró un enlace de descarga válido. Abre el archivo desde MediaFire.')
  }

  return {
    downloadLink,
    pageUrl: mediafireUrl,
    filename,
    filetype,
    size,
    uploaded,
    type,
    sinDirecto: false,
    sizeBytes: 0
  }
}
