# Seguridad de dependencias y credenciales

Autor: Roxi <riokuroxi@gmail.com> · 24-dic-2026

Este documento explica cómo quedó resuelto el fallo del job `dependencias · sin avisos altos` y qué precauciones hay que tener con las credenciales que subes al bot.

## El problema

Después de los avisos publicados en diciembre de 2026, `npm audit --omit=dev --audit-level=high` fallaba por la cadena de dependencias de `cheerio@1.2.0`:

| Paquete | Rango afectado | Aviso principal |
| --- | --- | --- |
| `domutils` | `<=4.0.2` | Agotamiento de CPU y desbordamiento de pila con documentos muy anidados (`GHSA-42h4-gpjh-8xhf` y otros cinco) |
| `htmlparser2` | `3.4.0 - 10.1.0` | Depende de `domutils` |
| `parse5` | `7.0.0 - 8.1.0` | Denegación de servicio por pares bajos mal formados (`GHSA-wp8c-jm64-5g84`) |
| `css-select` | `<=6.0.0` | Depende de `css-what` y `domutils` |
| `css-what` | `2.0.0 - 8.0.0` | Inyección de delimitadores CSS y desbordamiento de pila |
| `axios` | `1.0.0 - 1.21.1` | Omisión de `allowAbsoluteUrls` (`GHSA-26pv-57r2-4g6r`) |
| `minimatch` (vía `yt-search → node-fzf → redstar`) | `<=3.1.3` | ReDoS por comodines repetidos |

Bajar `cheerio` a `0.22.0`, que era lo que sugería `npm audit fix --force`, no servía: dejaba 7 avisos abiertos y rompía la API `cheerio.load`.

## Fundamento: por qué no basta con «actualizar cheerio»

No existe una versión más nueva que se pueda instalar: `cheerio@1.2.0` y `cheerio-select@2.1.0` son las últimas publicadas, y la corrección ya fusionada en upstream aún no sale en ninguna release ([cheerio#5852](https://github.com/cheeriojs/cheerio/issues/5852), [cheerio-select#1305](https://github.com/cheeriojs/cheerio-select/issues/1305), [PR #1210](https://github.com/cheeriojs/cheerio-select/pull/1210)). El detalle completo y el criterio de retirada están en la sección de compatibilidad más abajo.

## La solución

### 1. Versiones parcheadas en `overrides` (`package.json`)

| Paquete | Valor fijado | Motivo |
| --- | --- | --- |
| `axios` (dependencia directa y override `$axios`) | `^1.23.0` | Sale del rango afectado sin cambiar la API |
| `parse5` | `^8.1.1` | Primera versión fuera del rango afectado |
| `parse5-parser-stream` | `^8.1.1` | Alineada con `parse5` 8.x |
| `parse5-htmlparser2-tree-adapter` | `^8.0.2` | Alineada con `parse5` 8.x |
| `htmlparser2` | `^12.0.0` | Usa `domutils` 4.x parcheado |
| `domutils` | `^4.1.2` | Fuera del rango afectado |
| `css-select` | `^7.0.0` | Fuera del rango afectado |
| `css-what` | `^8.1.0` | Fuera del rango afectado |
| `cheerio-select` | `2.1.0` | Fijación exacta del objetivo de la capa de compatibilidad |
| `minimatch` dentro de `redstar` | `^11.0.22` | Cierra la cadena de `yt-search` sin tocar las demás dependencias |

### Capa de compatibilidad de `cheerio-select`

`cheerio-select@2.1.0` se fija de forma exacta en `overrides` y `scripts/patch-cheerio-select.cjs` (ejecutado en `postinstall`) adapta **los dos builds, ESM y CommonJS**, a la generación de dependencias fijada en `package.json`:

1. `_compileToken` → `_compileUnsafe` (nuevo punto de entrada de `css-select@7`).
2. `filters`, `pseudos` y `aliases`: tablas de extensión retiradas de `css-select`, provistas como objetos vacíos.
3. `DomUtils.isTag` (retirado en `domutils@4`): sustituido por `esTag`, comprobación equivalente sobre `node.type`, tanto en llamadas como en referencias `.filter(...)`.

**Por qué existe y por qué no basta con «actualizar cheerio»:** `cheerio@1.2.0` (23-ene-2026) y `cheerio-select@2.1.0` son las últimas versiones publicadas. Los avisos de la cadena siguen abiertos en upstream sin release: [cheerio#5852](https://github.com/cheeriojs/cheerio/issues/5852), [cheerio#5650](https://github.com/cheeriojs/cheerio/issues/5650), [cheerio-select#1305](https://github.com/cheeriojs/cheerio-select/issues/1305) y [cheerio-select#1307](https://github.com/cheeriojs/cheerio-select/issues/1307). El [PR #1210](https://github.com/cheeriojs/cheerio-select/pull/1210) (mergeado el 10-oct-2026) ya contiene **exactamente estos tres cambios** en `main`, pero todavía no se ha publicado. Esta capa es un **backport controlado de una corrección ya aceptada aguas arriba**, no un cambio improvisado ni un fork de `cheerio-select`.

**Controles y verificación:** es idempotente, valida la sintaxis de cada build en un archivo temporal con extensión `.mjs`/`.cjs` antes de reemplazarlo y falla con un mensaje explícito si upstream modifica las referencias esperadas (*fail-closed*). La prueba dedicada `test/cheerio-compat.test.js` comprueba tras `npm ci` la versión fijada, los dos builds, la idempotencia y el funcionamiento real de selectores en CommonJS y ESM; el CI añade `npm audit --omit=dev --audit-level=high` en 0 y la suite completa.

**Criterio de retirada:** cuando upstream publique una release con #1210 y las dependencias corregidas de #5852, se retiran el override exacto de `cheerio-select`, los overrides de la cadena HTML/CSS que dejen de ser necesarios y este script de `postinstall`.

### 3. Verificación

```bash
npm ci
npm audit --omit=dev --audit-level=high   # found 0 vulnerabilities
npm test                                  # 744/747, 0 fallos
npm run lint
```

Todos los jobs del CI, incluido `dependencias · sin avisos altos`, terminaron en `success` en el run `51471887651`.

## Cookies y credenciales

El archivo `cookies.txt` y `cookies/tiktok_cookies.txt` contienen sesiones autenticadas: son tan sensibles como una contraseña. Están excluidos en `.gitignore` y **nunca** deben subirse a GitHub ni compartirse por chat.

Usa siempre una **cuenta secundaria** para el bot, nunca tu cuenta personal de YouTube, TikTok ni WhatsApp principal. Si exportas cookies de tu cuenta personal y el servidor se bloquea o se comparte el archivo, puedes perder el acceso a esa cuenta.

Si necesitas renovarlas, consulta la [guía paso a paso en el README](../README.md#preguntas-frecuentes).
