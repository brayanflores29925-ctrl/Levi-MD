/**
 * Levi-MD - base Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
// ═══════════════════════════════════════════════════════════════════
//  lite-mode.js — Perfil de bajo consumo y carga perezosa de nativos
//
//  No elimina ningún comando ni función: reduce picos de RAM/CPU
//  acotando cachés, desactivando trabajo en segundo plano innecesario
//  y cargando sharp/node-webpmux únicamente cuando se usan.
// ═══════════════════════════════════════════════════════════════════

const TRUTHY = /^(1|true|on|si|sí|yes)$/i;
const FALSY = /^(0|false|off|no)$/i;

/** ¿Está activo el modo ligero (`LITE_MODE=1`)? */
export function isLiteMode(env = process.env) {
  return TRUTHY.test(String(env.LITE_MODE || "").trim());
}

/**
 * Límites de memoria y cachés según el modo activo.
 * Incluso fuera de LITE_MODE mantiene cotas estrictas para evitar OOM 24/7.
 */
export function liteLimits(env = process.env) {
  const lite = isLiteMode(env);
  const webPanelEnv = String(env.WEB_PANEL || "").trim();
  const menuVideoEnv = String(env.MENU_VIDEO || "").trim();
  const ytdlpEnv = String(env.YTDLP_AUTO_UPDATE || "").trim();
  const welcomeCardEnv = String(env.WELCOME_CARD || "").trim();
  const groupFetchEnv = String(env.SKIP_GROUP_FETCH || "").trim();

  return {
    lite,
    msgStoreMax: lite ? 250 : 600,
    msgStoreTtlMs: lite ? 15 * 60 * 1000 : 30 * 60 * 1000,
    signalCacheMax: lite ? 500 : 2000,
    signalCacheTtlSec: lite ? 180 : 300,
    retryCacheMax: lite ? 500 : 1500,
    retryCacheTtlSec: lite ? 900 : 1800,
    dbMemMax: lite ? 400 : 1200,
    dbMemTtlMs: lite ? 3 * 60 * 1000 : 8 * 60 * 1000,
    sqliteCacheKB: lite ? -4000 : -8000,
    metaCacheMax: lite ? 80 : 250,
    metaCacheTtlMs: lite ? 3 * 60 * 1000 : 5 * 60 * 1000,
    ttlCacheMax: lite ? 400 : 1500,
    skipGroupFetch: groupFetchEnv ? TRUTHY.test(groupFetchEnv) : lite,
    skipWelcomeCard: welcomeCardEnv ? FALSY.test(welcomeCardEnv) : lite,
    skipMenuVideo: menuVideoEnv ? FALSY.test(menuVideoEnv) : lite,
    skipYtdlpAutoUpdate: ytdlpEnv ? FALSY.test(ytdlpEnv) : lite,
    disableWebPanel: webPanelEnv ? FALSY.test(webPanelEnv) : false,
  };
}

let _sharpPromise = null;
/** Carga `sharp` bajo demanda y acota su caché/hilos para evitar fugas de libvips. */
export async function getSharp() {
  if (!_sharpPromise) {
    _sharpPromise = import("sharp")
      .then((mod) => {
        const sharp = mod.default || mod;
        try {
          if (isLiteMode()) {
            sharp.cache(false);
            sharp.concurrency(1);
          } else {
            sharp.cache({ memory: 24, files: 0, items: 20 });
            sharp.concurrency(2);
          }
        } catch {
          // Algunos builds wasm no exponen cache/concurrency completos
        }
        return sharp;
      })
      .catch((err) => {
        _sharpPromise = null;
        throw err;
      });
  }
  return _sharpPromise;
}

let _webpPromise = null;
/** Carga `node-webpmux` bajo demanda. */
export async function getWebpMux() {
  if (!_webpPromise) {
    _webpPromise = import("node-webpmux")
      .then((mod) => mod.default || mod)
      .catch((err) => {
        _webpPromise = null;
        throw err;
      });
  }
  return _webpPromise;
}

export default { isLiteMode, liteLimits, getSharp, getWebpMux };
