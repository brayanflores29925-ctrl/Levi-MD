/**
 * Levi-MD
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import axios from "axios";
import { getChannelContext } from "../../src/lib/contextBuilder.js";

const GUS_API = (process.env.GUS_API_URL || "https://gus-api-md.vercel.app/api").replace(/\/+$/, "");
// ⚠️ Key hardcodeada a pedido del dueño. Ojo: el repo es público, cualquiera puede leerla.
// El .env sigue teniendo prioridad si define GUS_API_KEY.
const GUS_KEY = (process.env.GUS_API_KEY || "gus_1798780348.0647df10e6c2.724b743481d66f1a").trim();
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

// La key viaja en la cabecera; no incluirla en mensajes ni registros.
function gusHeaders() {
  const h = { "User-Agent": UA };
  if (GUS_KEY) h["x-api-key"] = GUS_KEY;
  return h;
}
function gusParams(extra = {}) {
  return GUS_KEY ? { key: GUS_KEY, ...extra } : { ...extra };
}

// Acepta el formato plano (data: [...]) y el nuevo anidado (data: { info, results: [...] })
function normalizarPistasGus(data) {
  const results = Array.isArray(data?.results) ? data.results : Array.isArray(data) ? data : [];
  return results
    .map((t) => {
      const dl = Array.isArray(t.download)
        ? t.download.find((d) => d?.url)?.url || null
        : t.descarga || t.download_url || null;
      return {
        id: t.id || "",
        title: t.titulo || t.title || "Pista Spotify",
        artist: t.artista || t.artist || "Spotify",
        album: t.album || "",
        duration: t.duracion || t.duration || "",
        cover: t.portada || t.thumb || t.thumbnail || null,
        url: t.url || "",
        audioUrl: dl,
      };
    })
    .filter((t) => t.url || t.audioUrl);
}

function parseDurationSeconds(durationStr, ms) {
  if (typeof ms === "number" && ms > 0) return Math.round(ms / 1000);
  if (typeof durationStr === "number" && durationStr > 0) return Math.round(durationStr);
  if (typeof durationStr === "string" && durationStr.includes(":")) {
    const parts = durationStr.split(":").map(Number);
    if (parts.length === 2) return parts[0] * 60 + parts[1];
    if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  }
  return 0;
}

export async function searchSpotify(query, limite = 5) {
  // 1. Gus-API (principal)
  try {
    const res = await axios.get(`${GUS_API}/spotify`, {
      params: gusParams({ q: query, limite }),
      timeout: 12000,
      headers: gusHeaders(),
    });
    const items = normalizarPistasGus(res.data?.data);
    if ((res.data?.ok || res.data?.status) && items.length > 0) {
      return items;
    }
  } catch {}

  // 2. Respaldo Izuka
  try {
    const res = await axios.get(`https://my.izuka-api.xyz/api/search/spotify-search?query=${encodeURIComponent(query)}`, {
      timeout: 10000,
      headers: { "User-Agent": UA },
    });
    if (res.data?.status && Array.isArray(res.data.result) && res.data.result.length > 0) {
      return res.data.result.map((t) => ({
        id: t.id || "",
        title: t.title || t.titulo || "Pista Spotify",
        artist: t.artist || t.artista || "Spotify",
        album: t.album || "",
        duration: t.duration || "",
        cover: t.thumb || t.thumbnail || null,
        url: t.url || "",
      })).filter((t) => t.url);
    }
  } catch {}

  // 3. Respaldo Nexray
  try {
    const res = await axios.get(`https://api.nexray.eu.cc/search/spotify?q=${encodeURIComponent(query)}`, {
      timeout: 10000,
      headers: { "User-Agent": UA },
    });
    if (res.data?.status && Array.isArray(res.data.result) && res.data.result.length > 0) {
      return res.data.result.map((t) => ({
        id: t.id || "",
        title: t.title || t.titulo || "Pista Spotify",
        artist: t.artist || t.artista || "Spotify",
        album: t.album || "",
        duration: t.duration || "",
        cover: t.thumbnail || t.thumb || null,
        url: t.url || "",
      })).filter((t) => t.url);
    }
  } catch {}

  return [];
}

export async function downloadSpotifyTrack(trackUrl, { verificarAudio = false } = {}) {
  const preparar = async (item) => verificarAudio
    ? { ...item, audio: await fetchAudioPayload(item.url) }
    : item;
  // 1. Gus-API /spotify/dl (principal)
  try {
    const res = await axios.get(`${GUS_API}/spotify/dl`, {
      params: { url: trackUrl },
      timeout: 15000,
      headers: gusHeaders(),
    });
    const d = res.data?.data;
    const audioUrl =
      d?.descarga ||
      (Array.isArray(d?.download) ? d.download.find((x) => x?.url)?.url : d?.download) ||
      d?.download_url ||
      d?.mp3;
    if ((res.data?.ok || res.data?.status) && audioUrl && !String(audioUrl).includes("/spotify/dl?")) {
      return await preparar({
        url: audioUrl,
        title: d.titulo || d.title || "",
        artist: d.artista || d.artist || "",
        album: d.album || "",
        cover: d.portada || d.cover_url || null,
        duration: d.duracion || d.duration || "",
        provider: "Gus-API",
      });
    }
  } catch {}

  // 2. Respaldo Izuka
  try {
    const res = await axios.get(`https://my.izuka-api.xyz/api/downloader/spotify?url=${encodeURIComponent(trackUrl)}`, {
      timeout: 15000,
      headers: { "User-Agent": UA },
    });
    if (res.data?.status && res.data?.result?.download_url) {
      return await preparar({
        url: res.data.result.download_url,
        title: res.data.result.title || "",
        artist: res.data.result.artist || "",
        album: "",
        cover: res.data.result.cover_url || null,
        duration: res.data.result.duration || "",
        provider: "Izuka Spotify",
      });
    }
  } catch {}

  // 3. Respaldo Nexray
  try {
    const res = await axios.get(`https://api.nexray.eu.cc/downloader/spotify?url=${encodeURIComponent(trackUrl)}`, {
      timeout: 15000,
      headers: { "User-Agent": UA },
    });
    if (res.data?.status && res.data?.result?.url) {
      return await preparar({
        url: res.data.result.url,
        title: res.data.result.title || "",
        artist: res.data.result.artist || "",
        album: "",
        cover: null,
        duration: "",
        provider: "Nexray Spotify",
      });
    }
  } catch {}

  return null;
}

async function fetchAudioPayload(audioUrl) {
  try {
    const res = await axios.get(audioUrl, {
      responseType: "arraybuffer",
      timeout: 45000,
      maxRedirects: 5,
      headers: { "User-Agent": UA },
    });
    const buf = Buffer.from(res.data);
    if (buf.length > 20 * 1024 && !String(res.headers["content-type"] || "").includes("json")) return buf;
  } catch {}
  throw new Error("El proveedor no pudo entregar el audio. Intenta de nuevo más tarde.");
}

export default {
  name: "spotify",
  aliases: ["sp", "spot", "spotifydl", "spotplay", "spdl"],
  category: "downloads",
  description: "Busca y descarga canciones de Spotify en formato MP3",
  usage: ".spotify <canción o link>",
  cooldown: 5,
  ownerOnly: false,
  groupOnly: false,
  adminOnly: false,

  async handler(sock, ctx) {
    const prefix = ctx.usedPrefix || ".";
    if (!ctx.arg) {
      return (
        `┏━▣ 🎧 *SPOTIFY · LEVI-MD*\n` +
        `┃ ▸ *Uso:* \`${prefix}spotify <canción o link>\`\n` +
        `┃ ▸ *Ej:* \`${prefix}spotify bad bunny monaco\`\n` +
        `┗━▣`
      );
    }

    const channelCtx = getChannelContext({ mentionedJid: [ctx.senderId] });
    const rawArg = ctx.arg.trim();
    const isSpotifyUrl = /^https?:\/\/open\.spotify\.com\/(intl-[a-z-]+\/)?track\/[a-zA-Z0-9]+/i.test(rawArg);

    let targetUrl = rawArg;
    let trackMeta = null;

    const waitMsg = await sock.sendMessage(
      ctx.chatId,
      {
        text: `⏳ *Buscando en Spotify...*\n> _${rawArg.slice(0, 50)}_`,
        contextInfo: channelCtx,
      },
      { quoted: ctx.full }
    );

    const key = waitMsg?.key;

    if (!isSpotifyUrl) {
      try {
        const results = await searchSpotify(rawArg, 3);
        if (!results || results.length === 0) {
          const errTxt = `❌ No se encontraron pistas en Spotify para: *${rawArg}*`;
          if (key) await sock.sendMessage(ctx.chatId, { text: errTxt, edit: key });
          return null;
        }
        trackMeta = results[0];
        targetUrl = trackMeta.url;
      } catch (e) {
        const errTxt = `❌ Error al buscar en Spotify: ${e.message}`;
        if (key) await sock.sendMessage(ctx.chatId, { text: errTxt, edit: key });
        return null;
      }
    }

    try {
      // download[] puede apuntar a /spotify/dl, que devuelve JSON, no audio.
      // Resolverlo siempre permite usar los proveedores de respaldo si Gus falla.
      const dl = await downloadSpotifyTrack(targetUrl, { verificarAudio: true });
      if (!dl?.url) {
        const errTxt = `❌ Los proveedores de Spotify no pudieron entregar el audio. Prueba más tarde o con \`${prefix}play <nombre>\`.`;
        if (key) await sock.sendMessage(ctx.chatId, { text: errTxt, edit: key });
        return null;
      }

      const title = dl.title || trackMeta?.title || "Pista Spotify";
      const artist = dl.artist || trackMeta?.artist || "Spotify";
      const album = dl.album || trackMeta?.album || "";
      const duration =
        trackMeta?.duration ||
        (typeof dl.duration === "number" && dl.duration > 0
          ? `${Math.floor(dl.duration / 60)}:${String(dl.duration % 60).padStart(2, "0")}`
          : dl.duration || "");
      const cover = dl.cover || trackMeta?.cover || null;
      const trackSeconds = parseDurationSeconds(
        duration,
        typeof dl.duration === "number" ? dl.duration * 1000 : 0
      );

      let cardText =
        `┏━▣ 🎧 *SPOTIFY · LEVI-MD*\n` +
        `┃ 🎵 *Título:* ${title}\n` +
        `┃ 👤 *Artista:* ${artist}\n`;
      if (album) cardText += `┃ 💿 *Álbum:* ${album}\n`;
      if (duration) cardText += `┃ ⏱️ *Duración:* ${duration}\n`;
      cardText += `┗━▣ _Enviando audio MP3..._`;

      if (cover) {
        try {
          await sock.sendMessage(
            ctx.chatId,
            {
              image: { url: cover },
              caption: cardText,
              contextInfo: channelCtx,
            },
            { quoted: ctx.full }
          );
        } catch {}
      }

      const safeFileName = `${artist} - ${title}`.replace(/[/\\?*:<>|"]/g, "").slice(0, 75) + ".mp3";
      const audioPayload = dl.audio;

      const audioMsg = await sock.sendMessage(
        ctx.chatId,
        {
          audio: audioPayload,
          mimetype: "audio/mpeg",
          fileName: safeFileName,
          seconds: trackSeconds,
          ptt: false,
          contextInfo: channelCtx,
        },
        { quoted: ctx.full }
      );

      if (key) {
        try {
          await sock.sendMessage(ctx.chatId, { text: `✅ *${title}* — ${artist}`, edit: key }, { _priority: true });
        } catch {}
      }

      return audioMsg ? null : "⚠️ No se pudo enviar el archivo de audio.";
    } catch (err) {
      const errTxt = `❌ Error al descargar de Spotify: ${err.message}`;
      if (key) {
        try { await sock.sendMessage(ctx.chatId, { text: errTxt, edit: key }); } catch {}
        return null;
      }
      return errTxt;
    }
  },
};
