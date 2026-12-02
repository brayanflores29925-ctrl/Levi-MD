/**
 * Levi-MD - base Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
// Herramientas de consulta sin claves: IA de texto, buscador, clima,
// Wikipedia y horóscopo. Sustituyen al antiguo listener paralelo que vivía
// dentro de play.js y pisaba comandos del router.

const UA = "Mozilla/5.0 (compatible; Levi-MD/3.9; +https://github.com/brayanflores29925-ctrl/Levi-MD)";
const TIMEOUT_MS = 15000;

async function pedir(url, opciones = {}) {
  const res = await fetch(url, {
    ...opciones,
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: { "User-Agent": UA, Accept: "application/json, text/plain, */*", ...(opciones.headers || {}) },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res;
}

function limpiarHtml(texto = "") {
  return String(texto)
    .replace(/<[^>]*>/g, "")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

async function iaTexto(prompt) {
  const res = await pedir(`https://text.pollinations.ai/${encodeURIComponent(prompt)}?model=openai`, {
    headers: { Accept: "text/plain" },
  });
  const texto = (await res.text()).trim();
  if (!texto) throw new Error("La IA no devolvió respuesta.");
  return texto;
}

async function buscarWeb(consulta) {
  const res = await pedir(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(consulta)}`, {
    headers: { Accept: "text/html" },
  });
  const html = await res.text();
  const resultados = [];
  const patron = /<a rel="nofollow" class="result__a" href="([^"]+)">([\s\S]*?)<\/a>(?:(?!<a rel="nofollow" class="result__a"))*?<a class="result__snippet"[^>]*>([\s\S]*?)<\/a>/g;
  let match;
  while ((match = patron.exec(html)) && resultados.length < 5) {
    let url = match[1];
    if (url.startsWith("//duckduckgo.com/l/?uddg=")) {
      url = decodeURIComponent(url.split("uddg=")[1].split("&")[0]);
    }
    resultados.push({
      titulo: limpiarHtml(match[2]),
      url,
      resumen: limpiarHtml(match[3]).slice(0, 180),
    });
  }
  return resultados;
}

const signos = [
  "Hoy es un buen día para tomar decisiones.",
  "La energía fluye a tu favor.",
  "Podrías recibir una noticia inesperada.",
  "Es momento de cuidar tu salud.",
  "Una conversación pendiente te dará claridad.",
  "Evita discusiones innecesarias y prioriza tu calma.",
];

export default {
  command: ["simi", "llama", "google", "clima", "wikipedia", "wiki", "horoscopo"],
  category: "utils",
  description: "Consultas sin clave: IA, buscador, clima, Wikipedia y horóscopo.",
  run: async ({ msg, command, usedPrefix, text }) => {
    const consulta = (text || "").trim();
    if (!consulta && command !== "horoscopo") {
      return msg.reply(`《✧》 Escribe qué quieres consultar.\n> Ejemplo: ${usedPrefix}${command} ${command === "clima" ? "Tegucigalpa" : "gatos"}`);
    }

    try {
      if (command === "simi" || command === "llama") {
        const prompt = command === "simi"
          ? `Responde como SimSimi, un loro gracioso y sarcástico. Sé breve. Usuario dice: ${consulta}`
          : consulta;
        const respuesta = await iaTexto(prompt);
        return msg.reply(`${command === "llama" ? "🦙" : "🤖"} ${respuesta}`);
      }

      if (command === "google") {
        const resultados = await buscarWeb(consulta);
        if (!resultados.length) {
          return msg.reply(`🔎 No pude extraer resultados. Búscalo aquí:\nhttps://www.google.com/search?q=${encodeURIComponent(consulta)}`);
        }
        const cuerpo = resultados
          .map((r, i) => `*${i + 1}.* ${r.titulo}\n🔗 ${r.url}${r.resumen ? `\n📝 ${r.resumen}` : ""}`)
          .join("\n\n");
        return msg.reply(`🔍 *Resultados para:* ${consulta}\n\n${cuerpo}`);
      }

      if (command === "clima") {
        const res = await pedir(`https://wttr.in/${encodeURIComponent(consulta)}?format=j1`);
        const data = await res.json();
        const actual = data?.current_condition?.[0];
        if (!actual) throw new Error("Sin datos del clima.");
        const zona = data?.nearest_area?.[0]?.areaName?.[0]?.value || consulta;
        return msg.reply(
          `🌤️ *Clima en ${zona}*\n\n`
          + `🌡️ Temperatura: ${actual.temp_C} °C\n`
          + `🤔 Sensación: ${actual.FeelsLikeC} °C\n`
          + `💨 Viento: ${actual.windspeedKmph} km/h\n`
          + `💧 Humedad: ${actual.humidity}%`,
        );
      }

      if (command === "wikipedia" || command === "wiki") {
        const url = "https://es.wikipedia.org/w/api.php?action=query&list=search&format=json&origin=*"
          + `&srsearch=${encodeURIComponent(consulta)}`;
        const res = await pedir(url);
        const data = await res.json();
        const articulo = data?.query?.search?.[0];
        if (!articulo) return msg.reply("《✧》 No encontré resultados en Wikipedia.");
        const titulo = limpiarHtml(articulo.title);
        const resumen = limpiarHtml(articulo.snippet);
        return msg.reply(
          `📚 *${titulo}*\n\n${resumen}...\n\n`
          + `🔗 https://es.wikipedia.org/wiki/${encodeURIComponent(titulo.replace(/ /g, "_"))}`,
        );
      }

      if (command === "horoscopo") {
        const signo = consulta || "tu signo";
        const frase = signos[Math.floor(Math.random() * signos.length)];
        return msg.reply(`🔮 *Horóscopo para ${signo.toUpperCase()}*\n\n${frase}`);
      }
    } catch (error) {
      return msg.reply(`《✧》 No pude completar la consulta.\n> ${error?.message || "Error de red"}`);
    }
    return null;
  },
};
