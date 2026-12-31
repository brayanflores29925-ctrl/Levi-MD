/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
// ═══════════════════════════════════════════════════════════════════
//  play-fuentes.js — De dónde sale el audio y el video de `.play`.
//
//  Salió de cmds/downloads/play.js (que tenía 753 líneas): aquí vive
//  todo lo que consigue los bytes — búsqueda de metadata, yt-dlp local,
//  CDN de audio, APIs de video — y las dos cachés (RAM y disco) que
//  evitan bajar dos veces la misma canción.
//
//  Lo que NO está aquí: la tarjeta, los botones, las reacciones y el
//  flujo con el usuario. Eso se quedó en el comando.
// ═══════════════════════════════════════════════════════════════════

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { execFile, spawn } from "node:child_process";
import { promisify } from "node:util";
import axios from "axios";
import { getAudioUrl } from "#downloader";
import { searchYouTube, getVideoInfoById } from "#lib/youtubeSearch";
import { fastFetch, globalFetchCache, isYtdlpAvailable, resolveYtdlpBinary } from "#lib/fastFetch";
import { downloadAudioSourceYtdlp, processMp3ForWhatsApp, isMp3Valid } from "#lib/mp3Utils";
import { argsClienteYtdlp } from "#lib/ytdlp-cliente";
import { conProceso } from "#lib/procesos";
import { getYtdlpEnv } from "#lib/ytdlp";
import log from "#logger";

const execFileAsync = promisify(execFile);
const MAX_MB_VIDEO = 400 * 1024 * 1024;
let _ffmpegCheck = null;

function tieneFfmpeg() {
  if (!_ffmpegCheck) {
    _ffmpegCheck = execFileAsync("ffmpeg", ["-version"], { timeout: 3000, windowsHide: true })
      .then(() => true)
      .catch(() => false);
  }
  return _ffmpegCheck;
}

// ── Red y archivos ──────────────────────────────────────────
export async function descargarBuffer(url, timeoutMs = 5000) {
  if (!url || typeof url !== "string") return null;
  try {
    const res = await fastFetch(url, { timeout: timeoutMs });
    if (!res?.ok) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    return buf && buf.length ? buf : null;
  } catch { return null; }
}


// ── Caché de audio: RAM y disco ─────────────────────────────
const MAX_MB_AUDIO = 100 * 1024 * 1024;

const MB = 1024 * 1024;

const AUDIO_CACHE_TTL_MS = 10 * 60 * 1000;
const MAX_AUDIO_CACHE_ENTRIES = 10;
const DISK_AUDIO_CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_DISK_AUDIO_CACHE_BYTES = 350 * MB;
const DISK_AUDIO_CACHE_DIR = path.join(process.cwd(), "cache", "play-audio");


// ── yt-dlp local (se detecta una vez) ────────────────────────
let YTDLP = process.env.YTDLP_PATH || "yt-dlp";
let ytdlpDisponible = null;


// ── Nombres, duraciones y validaciones ──────────────────────
export function sanitizeFilename(name = "audio") {
  return String(name)
    .replace(/\.(mp3|mp4|mkv|webm|mov|avi|m4a)$/i, "")
    .replace(/[\\/:*?"<>|]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 100) || "audio";
}

export function parseDurationSeconds(label = "") {
  if (typeof label === "number" && label > 0) return Math.round(label);
  const parts = String(label || "").trim().split(":").map(Number);
  if (!parts.length || parts.some(p => !Number.isFinite(p))) return 0;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return 0;
}

export function esMp4Valido(buf) {
  if (!buf || buf.length < 12) return false;
  try { return buf.slice(4, 8).toString("latin1") === "ftyp"; } catch { return false; }
}


// ── Identificador de YouTube ─────────────────────────────────
export const getVideoId = (text = "") => {
  const raw = String(text || "").trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(raw)) return raw;
  const patterns = [
    /youtu\.be\/([a-zA-Z0-9_-]{11})/,
    /youtube\.com\/watch\?v=([a-zA-Z0-9_-]{11})/,
    /youtube\.com\/embed\/([a-zA-Z0-9_-]{11})/,
    /youtube\.com\/shorts\/([a-zA-Z0-9_-]{11})/,
    /youtube\.com\/live\/([a-zA-Z0-9_-]{11})/,
    /youtube\.com\/v\/([a-zA-Z0-9_-]{11})/,
    /[?&]v=([a-zA-Z0-9_-]{11})/,
  ];
  for (const pattern of patterns) {
    const m = raw.match(pattern);
    if (m?.[1]) return m[1];
  }
  return null;
};



// ── Metadata de YouTube ──────────────────────────────────────
async function getVideoInfoFast(videoId) {
  const cacheKey = `ytmeta:${videoId}`;
  const cached = globalFetchCache.get(cacheKey);
  if (cached) return cached;
  try {
    const res = await fastFetch(`https://www.youtube.com/oembed?url=https://youtu.be/${videoId}&format=json`, { timeout: 4000 });
    if (!res.ok) return null;
    const json = await res.json();
    const info = {
      videoId,
      url: `https://youtu.be/${videoId}`,
      title: json.title || "Audio",
      thumbnail: json.thumbnail_url || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
      author: { name: json.author_name || "Desconocido" },
      timestamp: "",
      ago: "",
      views: 0,
    };
    globalFetchCache.set(cacheKey, info, 60 * 60 * 1000);
    return info;
  } catch {
    return null;
  }
}

export async function getVideoInfo(input, video_id) {
  if (video_id) {
    const fast = await getVideoInfoFast(video_id);
    if (fast) return fast;
    try {
      const info = await getVideoInfoById(video_id);
      if (info) return { ...info, url: `https://youtu.be/${video_id}`, thumbnail: info.thumbnail || info.image };
    } catch {}
  }
  const palabras = String(input || '').toLowerCase().split(/\s+/).filter(w => w.length > 1);
  const queries = [...new Set([input, `${input} official audio`, `${input} song`, [...palabras].reverse().join(' ')])];
  for (const q of queries) {
    try {
      const s = await searchYouTube(q, { limit: 5 });
      const list = s?.videos || (Array.isArray(s) ? s : []);
      if (!list.length) continue;
      // Elegir el que mas palabras comparta con lo que pidio el usuario
      const scored = list.map(v => {
        const txt = ((v.title || '') + ' ' + (v.author?.name || '')).toLowerCase();
        const score = palabras.filter(w => txt.includes(w)).length;
        return { v, score };
      }).sort((a, b) => b.score - a.score);
      if (scored[0].score > 0) return scored[0].v;
      // Si ninguno coincide, igual devolver el primero del intento original
      if (q === input) return list[0];
    } catch {}
  }
  return null;
}

// ── Caché RAM + Disco de Audio Procesado ─────────────────────


// ── Caché RAM + Disco de Audio Procesado ─────────────────────
const audioProcesadoCache = new Map();

function limpiarAudioCache() {
  const now = Date.now();
  for (const [key, entry] of audioProcesadoCache) {
    if (entry.expires <= now) audioProcesadoCache.delete(key);
  }
  while (audioProcesadoCache.size > MAX_AUDIO_CACHE_ENTRIES) {
    audioProcesadoCache.delete(audioProcesadoCache.keys().next().value);
  }
}

function audioCacheKey(job = {}) {
  return job.videoId || getVideoId(job.url) || job.url || job.title;
}

function audioDiskCachePaths(job = {}) {
  const rawKey = audioCacheKey(job);
  if (!rawKey) return null;
  const key = crypto.createHash("sha1").update(String(rawKey)).digest("hex");
  return {
    audio: path.join(DISK_AUDIO_CACHE_DIR, `${key}.mp3`),
    meta: path.join(DISK_AUDIO_CACHE_DIR, `${key}.json`),
  };
}

function leerAudioDiskCache(job = {}) {
  try {
    const paths = audioDiskCachePaths(job);
    if (!paths || !fs.existsSync(paths.audio) || !fs.existsSync(paths.meta)) return null;
    const meta = JSON.parse(fs.readFileSync(paths.meta, "utf8"));
    if (!meta?.createdAt || Date.now() - meta.createdAt > DISK_AUDIO_CACHE_TTL_MS) return null;
    const stat = fs.statSync(paths.audio);
    if (!stat.size || stat.size > MAX_MB_AUDIO) return null;
    const buffer = fs.readFileSync(paths.audio);
    if (!isMp3Valid(buffer)) return null;
    fs.utimesSync(paths.audio, new Date(), new Date());
    return { buffer, seconds: Number(meta.seconds || 0), cached: "disk" };
  } catch {
    return null;
  }
}

function guardarAudioDiskCache(job = {}, result = {}) {
  try {
    if (!result?.buffer?.length || result.buffer.length > MAX_MB_AUDIO) return;
    const paths = audioDiskCachePaths(job);
    if (!paths) return;
    fs.mkdirSync(DISK_AUDIO_CACHE_DIR, { recursive: true });
    fs.writeFileSync(paths.audio, result.buffer);
    fs.writeFileSync(paths.meta, JSON.stringify({ createdAt: Date.now(), seconds: result.seconds || 0, title: job.title || "Audio" }));
  } catch {}
}

async function descargarAudioFuenteYtdlp(url) {
  const src = await downloadAudioSourceYtdlp(url, YTDLP);
  return { buffer: src.buffer, origen: "raw-local", ext: src.ext };
}

/**
 * Respaldo de audio cuando YouTube pide verificación (IP de datacenter):
 * SoundCloud suele responder sin cookies. yt-dlp descarga el streaming HLS
 * y lo convierte con ffmpeg; --ignore-errors salta los tracks con DRM.
 *
 * @param {string} consulta
 * @returns {Promise<{buffer:Buffer, origen:string, ext:string}|null>}
 */
async function descargarAudioSoundcloud(consulta) {
  // SoundCloud corta la búsqueda en el primer «|» (devuelve 0 entradas y
  // cuelga): se quitan separadores y paréntesis antes de buscar.
  const query = String(consulta || "")
    .replace(/\s*[|·•–—]\s*/g, " ")
    .replace(/[([][^)\]]*[)\]]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!query) return null;
  const tmpBase = path.join(process.cwd(), "bin", ".tmp");
  try { fs.mkdirSync(tmpBase, { recursive: true }); } catch {}
  const tmpDir = fs.mkdtempSync(path.join(tmpBase, "sc-audio-"));
  const args = [
    "-f", "bestaudio[ext=m4a]/bestaudio[ext=webm]/bestaudio/best",
    "--no-playlist", "--no-warnings", "--no-part", "--ignore-errors",
    // Sin filtro caen mixes de 82 minutos (39 MB): duración y tamaño máximos.
    "--match-filter", "duration < 600 & !is_live",
    "--max-filesize", "40M",
    "--playlist-items", "1-4",
    ...argsClienteYtdlp(),
    "-o", path.join(tmpDir, "audio.%(ext)s"),
    `scsearch3:${query}`,
  ];
  try {
    // yt-dlp sale con código 1 si UN track del search tiene DRM, aunque los
    // demás se descarguen bien: el error no debe tirar el archivo válido.
    try {
      await conProceso(
        () => execFileAsync(YTDLP, args, { timeout: 35000, windowsHide: true, cwd: tmpDir }),
        "yt-dlp soundcloud",
      );
    } catch {}
    const archivo = fs.readdirSync(tmpDir).find(f => /^audio\.[a-z0-9]+$/i.test(f));
    if (!archivo) return null;
    const buffer = fs.readFileSync(path.join(tmpDir, archivo));
    if (buffer.length < 50 * 1024) return null;
    return { buffer, origen: "soundcloud", ext: path.extname(archivo).slice(1) || "audio" };
  } catch {
    return null;
  } finally {
    try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch {}
  }
}

async function descargarAudioSmart(job) {
  // 1. Probar yt-dlp local si está disponible
  if (ytdlpDisponible && job.url) {
    try {
      const src = await descargarAudioFuenteYtdlp(job.url);
      if (src?.buffer?.length) return src;
    } catch {}
  }

  // 2. Resolución vía getAudioUrl (búsqueda YouTube + yt-dlp local;
  //     los CDNs externos de terceros se eliminaron por estar caídos)
  const query = job.title ? `${job.title} ${job.channel || ""}` : (job.url || "");
  // getAudioUrl lanza cuando YouTube pide verificación por IP; sin este catch
  // se saltaba el respaldo de SoundCloud del paso 3.
  try {
    const audioData = await getAudioUrl(query);
    if (audioData?.url) {
      const res = await fastFetch(audioData.url, { timeout: 20000 });
      if (!res.ok) throw new Error(`HTTP ${res.status} al descargar stream`);
      const buffer = Buffer.from(await res.arrayBuffer());
      if (buffer.length < 20 * 1024) throw new Error("Audio corrupto o muy pequeño");
      return { buffer, origen: audioData.provider || "turbo-cdn", seconds: audioData.seconds || 0 };
    }
  } catch (e) {
    log.warn(`[play] YouTube no respondió para el audio (${String(e.message).slice(0, 80)}); probando SoundCloud`);
  }

  // 3. SoundCloud: última red cuando YouTube pide verificación por IP.
  const sc = await descargarAudioSoundcloud(query);
  if (sc?.buffer?.length) return sc;

  throw new Error("No se pudo obtener el audio de ninguna fuente");
}

async function prepararAudioProcesado(job) {
  const title = sanitizeFilename(job.title || "Audio");
  const cached = leerAudioDiskCache(job);
  if (cached) return cached;

  const audioDescargado = await descargarAudioSmart(job);
  const buffer = audioDescargado.buffer;
  if (buffer.length > MAX_MB_AUDIO) throw new Error("Archivo muy grande (>100MB)");

  let procesadoBuffer = buffer;
  let durSegundos = audioDescargado.seconds || parseDurationSeconds(job.duration);

  try {
    if (durSegundos > 1200) throw new Error('largo: sin procesar');
    const p = await processMp3ForWhatsApp(
      buffer,
      title,
      // Artista real del ID3: el canal de YouTube suele ser el artista.
      // Sin canal (ej. `.mp3 <nombre>`), cae al nombre por defecto.
      sanitizeFilename(job.channel || "").slice(0, 60) || undefined,
      128,
      audioDescargado.origen || "local",
      durSegundos,
    );
    if (p?.buffer) {
      procesadoBuffer = p.buffer;
      if (p.seconds) durSegundos = p.seconds;
    }
  } catch {}

  const result = { buffer: procesadoBuffer, seconds: durSegundos };
  guardarAudioDiskCache(job, result);
  return result;
}

export function obtenerAudioProcesado(job) {
  limpiarAudioCache();
  const key = audioCacheKey(job);
  const cached = key ? audioProcesadoCache.get(key) : null;
  if (cached && cached.expires > Date.now()) return cached.promise;
  const promise = prepararAudioProcesado(job).catch(e => {
    if (key) audioProcesadoCache.delete(key);
    throw e;
  });
  if (key) audioProcesadoCache.set(key, { promise, expires: Date.now() + AUDIO_CACHE_TTL_MS });
  return promise;
}

/**
 * ⚡ PRECALENTANDO: Inicia la descarga y procesamiento del audio en background
 * apenas se envía la tarjeta visual, eliminando la espera del usuario.
 */
export function precalentarAudio(job) {
  obtenerAudioProcesado(job).catch(() => {});
}


// ── Video: yt-dlp local + parser Izuka actualizado + respaldos ──

// Itags progresivos de YouTube que ya llevan vídeo + audio muxed en un solo MP4.
const ITAGS_MUXED_PREF = [22, 18, 59, 37];
// Itags DASH video-only de YouTube (sin pista de audio: evitar si hay muxed).
const ITAGS_VIDEO_ONLY = new Set([133, 134, 135, 136, 137, 160, 298, 299, 394, 395, 396, 397, 398, 399, 400, 401]);

/**
 * Extrae una URL descargable de vídeo MP4 (con audio incluido) de la
 * respuesta de `my.izuka-api.xyz/api/downloader/ytmp4`.
 *
 * Soporta tanto el formato antiguo (`result.download_url` / `result.url`)
 * como el formato nuevo (`result.data.medias[]`), evitando elegir streams
 * DASH video-only (p. ej. itag 136/135) que llegan mudos.
 *
 * @param {any} data
 * @returns {{url:string, calidad:string, title?:string}|null}
 */
export function extraerUrlVideoIzuka(data) {
  if (!data || typeof data !== "object") return null;

  const directo = data?.result?.download_url || data?.result?.url || data?.data?.download;
  if (typeof directo === "string" && /^https?:\/\//i.test(directo)) {
    const title = data?.result?.title || data?.title;
    return { url: directo, calidad: "720p", ...(title && title !== "None" ? { title } : {}) };
  }

  const medias = data?.result?.data?.medias || data?.data?.medias || data?.result?.medias;
  if (!Array.isArray(medias) || medias.length === 0) return null;

  const tituloRaw = data?.result?.data?.title || data?.result?.title;
  const title = tituloRaw && tituloRaw !== "None" ? String(tituloRaw) : undefined;

  const candidatas = [];
  for (const m of medias) {
    if (!m || m.locked) continue;
    const url = typeof m.url === "string" ? m.url.trim() : "";
    if (!/^https?:\/\//i.test(url)) continue;
    const fmt = String(m.format || "");
    // Descartar pistas de solo audio (.m4a, .weba, .mp3, audio/mp4, audio/webm)
    if (/\.(m4a|weba|mp3|opus|ogg)\b/i.test(fmt) || /mime=audio(?:%2F|\/)/i.test(url)) continue;
    const itagMatch = url.match(/[?&]itag=(\d+)/);
    const itag = itagMatch ? Number(itagMatch[1]) : 0;
    const esMp4 = /\.mp4\b/i.test(fmt) || /mime=video(?:%2F|\/)mp4/i.test(url) || itag === 18 || itag === 22;
    candidatas.push({
      url,
      calidad: String(m.quality || (itag === 22 ? "720p" : itag === 18 ? "360p" : "MP4")),
      itag,
      esMp4,
      requiresMerge: m.requiresMerge,
    });
  }

  if (candidatas.length === 0) return null;

  // 1. Priorizar itags progresivos con audio+vídeo (22 → 720p, 18 → 360p)
  for (const preferido of ITAGS_MUXED_PREF) {
    const hit = candidatas.find((c) => c.itag === preferido);
    if (hit) return { url: hit.url, calidad: hit.calidad, ...(title ? { title } : {}) };
  }

  // 2. Cualquier MP4 que NO sea un itag DASH video-only (p. ej. proxy pre-muxed)
  const muxedGenerico = candidatas.find(
    (c) => c.esMp4 && c.requiresMerge !== true && (!c.itag || !ITAGS_VIDEO_ONLY.has(c.itag)),
  );
  if (muxedGenerico) {
    return { url: muxedGenerico.url, calidad: muxedGenerico.calidad, ...(title ? { title } : {}) };
  }

  return null;
}

/**
 * Descarga el vídeo directamente con `yt-dlp` local (sin depender de APIs
 * públicas). Si hay `ffmpeg` combina hasta 720p H.264 + AAC; si no hay
 * `ffmpeg` descarga el formato progresivo MP4 con audio incluido (`itag 18`).
 *
 * @param {string} videoUrl
 * @returns {Promise<{buffer:Buffer, calidad:string, origen:string}|null>}
 */
/**
 * Metadata de un video por yt-dlp (`--simulate`), sin descargarlo.
 * Sirve para Facebook/X/TikTok/Instagram: es el extractor que mejor
 * aguanta los cambios de las plataformas y no depende de APIs de terceros.
 * @param {string} url
 */
export async function metadataConYtdlp(url) {
  if (!url || typeof url !== "string") return null;
  const disponible = await prepararYtdlp();
  if (!disponible) return null;
  const args = [
    "--simulate", "--no-warnings", "--no-playlist", "--socket-timeout", "15",
    "--print", "%(.{title,duration,thumbnail,ext,webpage_url,description})j",
    "--", url,
  ];
  try {
    const { stdout } = await conProceso(
      () => execFileAsync(YTDLP, args, { timeout: 25000, windowsHide: true }),
      "yt-dlp metadata",
    );
    const linea = String(stdout || "").trim().split(/\r?\n/).filter(Boolean).at(-1);
    if (!linea) return null;
    const j = JSON.parse(linea);
    if (!j || (!j.title && !j.webpage_url)) return null;
    return {
      title: j.title || null,
      duration: Number(j.duration) || null,
      thumbnail: j.thumbnail || null,
      ext: j.ext || null,
      webpage_url: j.webpage_url || url,
      description: j.description || null,
    };
  } catch {
    return null;
  }
}


function ejecutarYtdlpConProgreso(args, options, onProgress) {
  return new Promise((resolve, reject) => {
    const child = spawn(YTDLP, args, {
      ...options,
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
    });

    let stdout = "";
    let stderr = "";
    let terminado = false;

    const timer = setTimeout(() => {
      child.kill("SIGTERM");
      finalizar(new Error("yt-dlp superó el tiempo permitido"));
    }, 180000);

    function finalizar(error, resultado) {
      if (terminado) return;
      terminado = true;
      clearTimeout(timer);
      if (error) {
        error.stdout = stdout;
        error.stderr = stderr;
        reject(error);
      } else {
        resolve(resultado);
      }
    }

    function leer(chunk, destino) {
      const texto = chunk.toString();
      if (destino === "out") stdout = (stdout + texto).slice(-20000);
      else stderr = (stderr + texto).slice(-30000);

      const coincidencias = texto.match(/(?:\d{1,3}(?:\.\d+)?)%/g) || [];
      for (const valor of coincidencias) {
        const pct = Number.parseFloat(valor);
        if (Number.isFinite(pct)) {
          try { onProgress?.(Math.max(0, Math.min(100, pct))); } catch {}
        }
      }
    }

    child.stdout.on("data", chunk => leer(chunk, "out"));
    child.stderr.on("data", chunk => leer(chunk, "err"));
    child.on("error", error => finalizar(error));
    child.on("close", code => {
      if (code === 0) finalizar(null, { stdout, stderr });
      else finalizar(new Error(`yt-dlp terminó con código ${code}`));
    });
  });
}

export async function descargarVideoYtdlp(videoUrl, onProgress) {
  if (!videoUrl || typeof videoUrl !== "string") return null;
  const disponible = await prepararYtdlp();
  if (!disponible) return null;

  const conFfmpeg = await tieneFfmpeg();
  const formato = "best[height<=480][ext=mp4]/best[height<=480]/best";

  // `bin/` está en .gitignore y no viene en un clon limpio: sin crearlo,
  // mkdtempSync revienta con ENOENT y `.play` de vídeo no descarga nada.
  // La carpeta debe ser escribible en el host (por eso no se usa /tmp).
  const tmpBase = path.join(process.cwd(), "bin", ".tmp");
  try { fs.mkdirSync(tmpBase, { recursive: true }); } catch {}
  const tmpDir = fs.mkdtempSync(path.join(tmpBase, "shin-playvid-"));
  const outTemplate = path.join(tmpDir, "video.%(ext)s");
  const argsBase = [
    "-f", formato,
    "--paths", `temp:${tmpDir}`,
    "--paths", `home:${tmpDir}`,
    ...(conFfmpeg ? ["--merge-output-format", "mp4"] : []),
    "-N", "4",
    "--no-playlist",
    "--no-warnings",
    "--newline",
    "--max-filesize", "400M",
    ...argsClienteYtdlp(),
    "-o", outTemplate,
    "--", videoUrl,
  ];
  const argsConJs = process.execPath
    ? ["--js-runtimes", "node", ...argsBase]
    : argsBase;

  try {
    try {
      await conProceso(
        () => ejecutarYtdlpConProgreso(argsConJs, {
          timeout: 180000, cwd: tmpDir, env: getYtdlpEnv(),
        }, onProgress),
        "yt-dlp video",
      );
    } catch (err) {
      const msgErr = String(err?.stderr || err?.message || "");
      // Compatibilidad con versiones viejas de yt-dlp que no conocen --js-runtimes
      if (/--js-runtimes|unrecognized|no such option/i.test(msgErr)) {
        await conProceso(
          () => ejecutarYtdlpConProgreso(argsBase, {
            timeout: 180000, cwd: tmpDir, env: getYtdlpEnv(),
          }, onProgress),
          "yt-dlp video",
        );
      } else {
        throw err;
      }
    }

    const archivos = fs
      .readdirSync(tmpDir)
      .filter((f) => /\.(mp4|mkv|webm|mov)$/i.test(f) && !f.endsWith(".part"));
    if (archivos.length === 0) return null;

    const ruta = path.join(tmpDir, archivos[0]);
    const st = fs.statSync(ruta);
    if (!st.size || st.size < 20 * 1024 || st.size > MAX_MB_VIDEO) return null;

    const buffer = fs.readFileSync(ruta);
    return { buffer, calidad: "360p", origen: "yt-dlp" };
  } catch (err) {
    // Reintento con android,web: en host datacenter el cliente default lo bloquea YouTube
    try {
      const argsTvBase = [];
      for (let i = 0; i < argsBase.length; i++) {
        if (argsBase[i] === "--extractor-args") {
          i++;
          continue;
        }
        argsTvBase.push(argsBase[i]);
      }
      argsTvBase.splice(-2);
      const argsTv = [
        ...["--js-runtimes", "node"],
        ...argsTvBase,
        "--extractor-args", "youtube:player_client=android,web",
        "--", videoUrl,
      ];
      await conProceso(
        () => ejecutarYtdlpConProgreso(argsTv, {
          timeout: 180000, cwd: tmpDir, env: getYtdlpEnv(),
        }, onProgress),
        "yt-dlp video alternativo",
      );
      const archivos2 = fs.readdirSync(tmpDir).filter((f) => /\.(mp4|mkv|webm|mov)$/i.test(f) && !f.endsWith(".part"));
      if (archivos2.length) {
        const ruta2 = path.join(tmpDir, archivos2[0]);
        const st2 = fs.statSync(ruta2);
          if (!st2.size || st2.size > MAX_MB_VIDEO) return null;
          const buf2 = fs.readFileSync(ruta2);
        if (buf2.length > 20 * 1024 && buf2.length <= MAX_MB_VIDEO) {
            return { buffer: buf2, calidad: "360p", origen: "yt-dlp-tv" };
          }
      }
    } catch {}
    const detalle = String(err?.stderr || err?.stdout || err?.message || err)
      .replace(/\s+/g, " ").slice(0, 350);
    log.warn("[play] yt-dlp video falló, probando respaldo API: " + detalle);
    return null;
  } finally {
    try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch {}
  }
}

export async function descargarVideoApis(videoUrl, onProgress) {
  const fallos = [];
  const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36";

  // 1. Descarga local con yt-dlp
  try {
    const local = await descargarVideoYtdlp(videoUrl, onProgress);
    if (local?.buffer?.length > 20 * 1024) return local;
    fallos.push("yt-dlp: no devolvió un video válido");
  } catch (err) {
    fallos.push("yt-dlp: " + String(err?.message || err).slice(0, 180));
  }

  // 2. Respaldo Izuka
  try {
    const res = await axios.get(
      `https://my.izuka-api.xyz/api/downloader/ytmp4?url=${encodeURIComponent(videoUrl)}`,
      { timeout: 20000, headers: { "User-Agent": UA } }
    );
    const izuka = extraerUrlVideoIzuka(res.data);
    if (!izuka?.url) throw new Error("La API no devolvió enlace de descarga");

    const vRes = await fastFetch(izuka.url, { timeout: 60000 });
    if (!vRes.ok) throw new Error(`Descarga HTTP ${vRes.status}`);

    const buffer = Buffer.from(await vRes.arrayBuffer());
    if (buffer.length <= 50 * 1024) throw new Error("Video vacío o demasiado pequeño");
    if (buffer.length > MAX_MB_VIDEO) throw new Error("Video supera el límite permitido");

    return { buffer, calidad: izuka.calidad || "360p", origen: "izuka" };
  } catch (err) {
    fallos.push("Izuka: " + String(err?.message || err).slice(0, 180));
  }

  // 3. Respaldo Nexray
  try {
    const res = await axios.get(
      `https://api.nexray.eu.cc/downloader/ytmp4?url=${encodeURIComponent(videoUrl)}`,
      { timeout: 20000, headers: { "User-Agent": UA } }
    );
    const dl =
      res.data?.result?.url ||
      res.data?.result?.download_url ||
      res.data?.data?.url ||
      res.data?.data?.download_url ||
      res.data?.url ||
      res.data?.download_url;

    if (!dl || !/^https?:\/\//i.test(dl)) {
      throw new Error("La API no devolvió un enlace válido");
    }

    const vRes = await fastFetch(dl, { timeout: 60000 });
    if (!vRes.ok) throw new Error(`Descarga HTTP ${vRes.status}`);

    const buffer = Buffer.from(await vRes.arrayBuffer());
    if (buffer.length <= 50 * 1024) throw new Error("Video vacío o demasiado pequeño");
    if (buffer.length > MAX_MB_VIDEO) throw new Error("Video supera el límite permitido");

    return { buffer, calidad: "360p", origen: "nexray" };
  } catch (err) {
    fallos.push("Nexray: " + String(err?.message || err).slice(0, 180));
  }

  // 4. Respaldo SaveTube (protocolo usado por PontaLabs)
  try {
    const cdnRes = await axios.get(
      "https://media.savetube.vip/api/random-cdn",
      { timeout: 15000, headers: { "User-Agent": UA } }
    );

    const cdn = String(cdnRes.data?.cdn || "").trim();
    if (!/^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/i.test(cdn) ||
        cdn.includes("..") || cdn.toLowerCase() === "localhost") {
      throw new Error("No se recibió un CDN válido");
    }

    const base = `https://${cdn}`;
    const infoRes = await axios.post(
      `${base}/v2/info`,
      { url: videoUrl },
      {
        timeout: 25000,
        headers: { "User-Agent": UA, "Referer": "https://save-tube.com/" },
      }
    );

    const encrypted = infoRes.data?.data;
    if (typeof encrypted !== "string") {
      throw new Error("SaveTube no devolvió información válida");
    }

    const { createDecipheriv } = await import("node:crypto");
    const encryptedBuffer = Buffer.from(encrypted, "base64");
    if (encryptedBuffer.length <= 16 || encryptedBuffer.length % 16 !== 0) {
      throw new Error("Respuesta cifrada inválida");
    }

    const key = Buffer.from("C5D58EF67A7584E4A29F6C35BBC4EB12", "hex");
    const iv = encryptedBuffer.subarray(0, 16);
    const decipher = createDecipheriv("aes-128-cbc", key, iv);
    const decrypted = Buffer.concat([
      decipher.update(encryptedBuffer.subarray(16)),
      decipher.final(),
    ]);

    const info = JSON.parse(decrypted.toString("utf8"));
    if (!info?.key) throw new Error("No se obtuvo la clave de descarga");

    const downloadRes = await axios.post(
      `${base}/download`,
      { downloadType: "video", quality: "360", key: info.key },
      {
        timeout: 25000,
        headers: {
          "Content-Type": "application/json",
          "User-Agent": UA,
          "Referer": "https://save-tube.com/",
        },
      }
    );

    const dl = downloadRes.data?.data?.downloadUrl;
    if (!dl || !/^https?:\/\//i.test(dl)) {
      throw new Error("SaveTube no devolvió un enlace válido");
    }

    const vRes = await fastFetch(dl, { timeout: 90000 });
    if (!vRes.ok) throw new Error(`Descarga HTTP ${vRes.status}`);

    const buffer = Buffer.from(await vRes.arrayBuffer());
    if (buffer.length <= 50 * 1024) throw new Error("Video vacío o demasiado pequeño");
    if (buffer.length > MAX_MB_VIDEO) throw new Error("Video supera el límite permitido");

    return { buffer, calidad: "360p", origen: "savetube" };
  } catch (err) {
    fallos.push("SaveTube: " + String(err?.message || err).slice(0, 180));
  }

  log.warn("[play2] Fallaron todas las fuentes: " + fallos.join(" | "));
  throw new Error("Fallaron las fuentes de video: " + fallos.join(" | ").slice(0, 750));
}


export function prepararYtdlp() {
  if (!deteccionYtdlp) deteccionYtdlp = detectarYtdlp();
  return deteccionYtdlp;
}

let deteccionYtdlp = null;
async function detectarYtdlp() {
  ytdlpDisponible = await isYtdlpAvailable();
  if (ytdlpDisponible) {
    const bin = await resolveYtdlpBinary();
    if (bin) YTDLP = bin;
    log.info(`[play] ⚡ yt-dlp detectado (${YTDLP}): descargas locales rápidas`);
  }
  return !!ytdlpDisponible;
}
