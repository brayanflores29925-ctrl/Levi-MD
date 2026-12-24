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
| `minimatch` dentro de `redstar` | `^11.0.22` | Cierra la cadena de `yt-search` sin tocar las demás dependencias |

### 2. Adaptación de `cheerio-select` (`scripts/patch-cheerio-select.cjs`)

`cheerio@1.2.0` y `cheerio-select@2.1.0` fueron escritos para la generación anterior de esas librerías. Al forzar las versiones parcheadas, `cheerio-select` dejaba de cargar por tres cambios de API. El script `scripts/patch-cheerio-select.cjs`, ejecutado desde `postinstall`, adapta esos tres puntos:

1. `css-select` cambió `_compileToken` por `_compileUnsafe`: se actualiza el import en `cheerio-select/lib/esm/index.js`.
2. `css-select` ya no exporta `filters`, `pseudos` ni `aliases`: se sustituyen por objetos vacíos locales (los selectores y pseudo-selectores del bot siguen funcionando con la implementación propia de `cheerio-select`).
3. `domutils` 4.x ya no exporta `isTag`: se sustituye por la comprobación equivalente sobre `node.type` (`tag`, `script`, `style`).

El parche es idempotente, valida la sintaxis del archivo en un temporal antes de reemplazarlo y falla con un mensaje claro si la estructura de `cheerio-select` cambia, en vez de dejar una instalación rota en silencio.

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
