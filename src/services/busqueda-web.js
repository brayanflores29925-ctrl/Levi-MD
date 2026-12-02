/**
 * Levi-MD - base Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
// ═══════════════════════════════════════════════════════════════════
//  busqueda-web.js — Buscador sin claves con proveedores encadenados
//
//  DuckDuckGo empezó a responder 202 con una página de reto en vez de
//  resultados. Antes el comando decía «no pude extraer» aunque la red
//  estaba bien. Aquí se prueba DuckDuckGo, luego Bing (sin clave y con
//  resultados parseables) y por último Brave. Cada proveedor devuelve
//  `{ titulo, url, resumen }`; el primero que entregue algo gana.
// ═══════════════════════════════════════════════════════════════════

import * as cheerio from "cheerio";

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/144.0.0.0 Safari/537.36";

export function limpiarTexto(texto = "") {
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

/** Bing envuelve cada enlace en /ck/a?...&u=a1<base64>. */
export function desenvuelveBing(href = "") {
  try {
    const url = new URL(href, "https://www.bing.com");
    const u = url.searchParams.get("u");
    if (u) {
      // El parámetro `u` es base64 con prefijo `a1`. Si el destino no
      // es http(s), se descarta: no se devuelve el envoltorio de Bing
      // porque podría redirigir a un esquema peligroso.
      if (!u.startsWith("a1")) return "";
      const destino = Buffer.from(u.slice(2), "base64").toString("utf8");
      return /^https?:\/\//i.test(destino) ? destino : "";
    }
    return url.href;
  } catch {
    return "";
  }
}

export function parseDuckDuckGo(html, limite = 5) {
  const $ = cheerio.load(String(html || ""));
  const resultados = [];
  $("a.result__a").each((_, el) => {
    if (resultados.length >= limite) return false;
    let url = $(el).attr("href") || "";
    if (url.startsWith("//duckduckgo.com/l/?uddg=")) {
      url = decodeURIComponent(url.split("uddg=")[1].split("&")[0]);
    }
    const titulo = limpiarTexto($(el).text());
    if (!titulo || !/^https?:\/\//i.test(url)) return;
    const resumen = limpiarTexto(
      $(el).closest(".result").find(".result__snippet").first().text(),
    ).slice(0, 180);
    resultados.push({ titulo, url, resumen });
    return undefined;
  });
  return resultados;
}

export function parseBing(html, limite = 5) {
  const $ = cheerio.load(String(html || ""));
  const resultados = [];
  $("li.b_algo").each((_, el) => {
    if (resultados.length >= limite) return false;
    const a = $(el).find("h2 a").first();
    const titulo = limpiarTexto(a.text());
    const url = desenvuelveBing(a.attr("href") || "");
    if (!titulo || !/^https?:\/\//i.test(url)) return;
    const resumen = limpiarTexto(
      $(el).find(".b_caption p").first().text(),
    ).slice(0, 180);
    resultados.push({ titulo, url, resumen });
    return undefined;
  });
  return resultados;
}

export function parseBrave(html, limite = 5) {
  const $ = cheerio.load(String(html || ""));
  const resultados = [];
  $(".snippet[data-type='web']").each((_, el) => {
    if (resultados.length >= limite) return false;
    // Brave envuelve los enlaces en /go/v1/<token>. El <a> visible de
    // respaldo lleva la URL real del resultado.
    const candidatos = $(el).find("a[href]")
      .map((__, a) => $(a).attr("href") || "")
      .get()
      .filter((href) => /^https?:\/\//i.test(href) && !href.includes("/a/redirect?"));
    const url = candidatos[0] || "";
    const titulo = limpiarTexto($(el).find(".title, .heading-title").first().text());
    if (!titulo || !url) return;
    const resumen = limpiarTexto(
      $(el).find(".generic-snippet, .snippet-description, .snippet-content").first().text()
      || $(el).find(".content, .snippet-description").first().text()
      || $(el).text(),
    ).replace(titulo, "").slice(0, 180);
    resultados.push({ titulo, url, resumen });
    return undefined;
  });
  return resultados;
}

const PROVEEDORES = [
  {
    nombre: "duckduckgo",
    url: (q) => `https://html.duckduckgo.com/html/?q=${encodeURIComponent(q)}`,
    parse: parseDuckDuckGo,
  },
  {
    nombre: "bing",
    url: (q) => `https://www.bing.com/search?q=${encodeURIComponent(q)}&setlang=es`,
    parse: parseBing,
  },
  {
    nombre: "brave",
    url: (q) => `https://search.brave.com/search?q=${encodeURIComponent(q)}&source=web`,
    parse: parseBrave,
  },
];

/**
 * Devuelve resultados del primer proveedor que funcione y de qué fuente
 * salieron. `fetchImpl` permite probar sin red.
 */
export async function buscarWeb(consulta, {
  fetchImpl = fetch,
  limite = 5,
  timeoutMs = 15000,
  proveedores = PROVEEDORES,
} = {}) {
  const q = String(consulta || "").trim();
  if (!q) throw new Error("Escribe una búsqueda.");
  const errores = [];
  for (const proveedor of proveedores) {
    try {
      const res = await fetchImpl(proveedor.url(q), {
        headers: { "User-Agent": UA, Accept: "text/html", "Accept-Language": "es-ES,es;q=0.9" },
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const resultados = proveedor.parse(await res.text(), limite);
      if (resultados.length) return { fuente: proveedor.nombre, resultados };
      errores.push(`${proveedor.nombre}: sin resultados`);
    } catch (e) {
      errores.push(`${proveedor.nombre}: ${e.message}`);
    }
  }
  return { fuente: null, resultados: [], errores };
}

export { PROVEEDORES };
export default buscarWeb;
