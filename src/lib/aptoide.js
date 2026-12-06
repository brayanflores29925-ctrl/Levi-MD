/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
const API = "https://ws75.aptoide.com/api/7/apps/search";

export function enlaceAptoide(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password && !url.port &&
      (url.hostname === "aptoide.com" || url.hostname.endsWith(".aptoide.com")) ? url.href : null;
  } catch { return null; }
}

export async function buscarApk(query, { fetchImpl = fetch } = {}) {
  const text = String(query || "").trim();
  if (!text || text.length > 200) throw new Error("Consulta inválida");
  const url = new URL(API);
  url.searchParams.set("query", text);
  url.searchParams.set("limit", "10");
  const response = await fetchImpl(url, { signal: AbortSignal.timeout(12000), redirect: "error" });
  if (!response.ok) throw new Error("Aptoide no está disponible");
  const data = await response.json();
  if (data?.info?.status !== "OK" || !Array.isArray(data?.datalist?.list)) throw new Error("Respuesta inválida de Aptoide");
  const entry = data.datalist.list.find(x => enlaceAptoide(x?.file?.path));
  if (!entry) return null;
  const bytes = Number(entry.file.filesize ?? entry.size);
  return {
    name: String(entry.name || "Aplicación").slice(0, 100),
    package: String(entry.package || "Desconocido").slice(0, 200),
    updated: String(entry.updated || "Desconocida").slice(0, 40),
    bytes: Number.isFinite(bytes) && bytes > 0 ? bytes : null,
    url: enlaceAptoide(entry.file.path),
    rank: String(entry.file.malware?.rank || "UNKNOWN").toUpperCase().slice(0, 40),
  };
}
