<div align="center">

<img src="docs/assets/levi-anim.svg" alt="Levi-MD — bot de WhatsApp" width="100%">
<img src="assets/imagenes/levi-menu-1.jpg" alt="Levi, la mascota del bot" width="260">

# Levi-MD · Edición Lite

**Tu primer bot de WhatsApp: se instala con una línea y funciona 24/7 sin gastar casi memoria.**

![versión](https://img.shields.io/badge/versión-v4.0.0-25D366?style=for-the-badge)
![node](https://img.shields.io/badge/Node.js-%3E%3D22.5-339933?style=for-the-badge&logo=node.js&logoColor=white)
![comandos](https://img.shields.io/badge/comandos-326-EE3D86?style=for-the-badge)
![licencia](https://img.shields.io/badge/licencia-AGPL--3.0-7C3AED?style=for-the-badge)

[![Música y videos, stickers, grupos seguros y activo 24/7](docs/assets/que-hace-levi.svg)](#menú-y-comandos)

[▶ Empieza aquí](#empieza-aquí) · [⬇ Descargar Termux](#paso-1-instala-termux-actualizado) · [A mano](#instalación-manual) · [Primeros comandos](#primeros-comandos) · [Ayuda](#preguntas-frecuentes) · [Documentación](docs/INDICE.md)

[![Tres pasos: instalar Termux, pegar una línea, escribir el código en WhatsApp](docs/assets/inicio-rapido.svg)](#paso-1-instala-termux-actualizado)

</div>

---

## Empieza aquí

> **Nunca has montado un bot?** No pasa nada. Son **3 pasos**, sin saber programar y sin pagar nada. Usa un **número secundario** de WhatsApp (no tu cuenta personal) y listo.

### Paso 1: instala Termux actualizado

[![Descargar Termux v0.118.3 — APK oficial](docs/assets/termux-apk.svg)](https://github.com/termux/termux-app/releases/download/v0.118.3/termux-app_v0.118.3%2Bgithub-debug_universal.apk)

📱 **Descarga el APK oficial de Termux `v0.118.3` desde GitHub Releases** (el enlace directo, sin tiendas):

[⬇ Descargar APK universal (cualquier Android)](https://github.com/termux/termux-app/releases/download/v0.118.3/termux-app_v0.118.3%2Bgithub-debug_universal.apk) · [🤖 APK arm64‑v8a (la mayoría de móviles)](https://github.com/termux/termux-app/releases/download/v0.118.3/termux-app_v0.118.3%2Bgithub-debug_arm64-v8a.apk) · [📦 Ver todas las versiones](https://github.com/termux/termux-app/releases/latest)

> ⚠️ **No instales Termux desde Google Play**: esa versión quedó abandonada en 2020 y **no puede ejecutar bots**. Si la tenías, desinstálala y abre el APK de arriba. Al abrirlo por primera vez, Android puede pedirte permitir «instalar apps desconocidas»: acéptalo solo para este APK oficial.

### Paso 2: pega una sola línea en Termux

```sh
curl -fsSL https://raw.githubusercontent.com/brayanflores29925-ctrl/Levi-MD/v4.0.0/shin.sh | sh
```

Descarga el bot, instala lo necesario y te guía para vincularlo.

> ⏱️ **La primera vez tarda aproximadamente 5–10 minutos** (baja Node.js, las librerías del bot y `ffmpeg`, que es pesado para audio y vídeo). En un móvil lento o con datos móviles puede tardar un poco más. **No cierres la terminal** aunque parezca que se detuvo: sigue trabajando.

### Paso 3: vincular WhatsApp (sin escanear QR)

1. El bot te pregunta **tu número de WhatsApp** en la terminal (con código de país, por ejemplo `+52 55 1234 5678`).
2. Te muestra un **código de 8 caracteres** en la consola.
3. En tu **número secundario**, abre WhatsApp → *Ajustes › Dispositivos vinculados › Vincular un dispositivo › Vincular con número* y escribe ese código.
4. El panel del bot se abre **solo**, ya conectado. ¡Listo!

### Primeros comandos

<div align="center">

| ¿Lo que más usarás? | Escríbelo en el chat |
| --- | --- |
| Ver todos los comandos | `.menu` |
| Descargar una canción | `.play <enlace de YouTube>` |
| Comprobar que responde | `.ping` |

</div>

---

## Instalación manual

Si prefieres controlar cada paso (o ya tienes experiencia con la terminal):

```sh
# 1) Descarga el bot
git clone --depth=1 https://github.com/brayanflores29925-ctrl/Levi-MD.git
cd Levi-MD

# 2) Crea tu configuración y pon tu número de dueño (solo dígitos, con código de país)
cp .env.example .env
nano .env          # ejemplo México: OWNER_NUMBER=5215512345678 (también sirve 525512345678)

# 3) Instala las dependencias
npm ci

# 4) Arranca en modo Lite (pensado para Termux y VPS pequeños)
npm run start:lite
```

Arrancará pidiendo tu número y mostrando el código de vinculación, igual que en el Paso 3. Para arrancar en modo normal usa `npm start`; para volver más tarde basta `cd Levi-MD && npm run start:lite`.

<details>
<summary>Opciones principales de <code>.env</code></summary>

| Variable | Por defecto | Qué hace, en sencillo |
| --- | :---: | --- |
| `OWNER_NUMBER` | — | Tu número de dueño (solo dígitos, con código de país). También se cambia en vivo con `.admin_set`. |
| `OWNER_NAME` | `josue` | Nombre que muestra `.owner`. |
| `LITE_MODE` | `0` | `1` baja el consumo de memoria; `npm run start:lite` ya lo activa. |
| `WEB_PANEL` | `1` | `0` desactiva el panel web (ahorra ~25–40 MB de RAM). |
| `MENU_VIDEO` | `1` | `0` envía el menú como imagen ligera en vez de video. |
| `YTDL_ENABLED` | `0` | `1` activa la descarga directa de YouTube con cookies (ver [guía](#el-bot-en-un-hosting-no-descarga-canciones-qué-hago)). |
| `BOT_PREFIX` | `.,/,!,#` | Símbolos que activan los comandos, por ejemplo `.menu`. |

</details>

> **Nunca compartas** tu `.env`, tus cookies, tus tokens ni la carpeta `Sessions/`. La guía completa de Termux está en [docs/TERMUX.md](docs/TERMUX.md).

---

## Preguntas frecuentes

<details>
<summary>¿Cómo mando comandos al bot?</summary>

Escribe `.menu` en el chat o en el grupo donde está el bot. El punto `.` es el prefijo por defecto y se cambia con `.setprefix`. Los comandos de dueño, como `.subircookies`, solo responden desde el número configurado en `OWNER_NUMBER`. En grupos, dale al bot permiso de *Enviar mensajes* (y *Leer mensajes* si usas moderación).

</details>

<details>
<summary>¿Puedo usar mi WhatsApp personal?</summary>

Puedes, pero **no es recomendable**. Usa un **número secundario**: si WhatsApp suspende la sesión del bot o hay que re-vincular, tu chat personal no se ve afectado. Lo mismo aplica para las cookies de YouTube.

</details>

<details>
<summary>Se me cerró la sesión / me vuelve a pedir el número</summary>

La sesión vive en la carpeta `Sessions/`. Si la borras o tu hosting la reinicia en cada despliegue, habrá que vincular de nuevo. En hostings con disco efímero, monta un volumen persistente para `Sessions/` y `cookies.txt`.

</details>

<details>
<summary>¿Por qué hay una capa de compatibilidad en <code>postinstall</code> y no una versión nueva de cheerio?</summary>

Porque **no existe una versión más nueva que instalar**: `cheerio@1.2.0` y `cheerio-select@2.1.0` son las últimas publicadas y arrastran avisos altos en sus dependencias. La corrección ya está fusionada en upstream ([PR #1210](https://github.com/cheeriojs/cheerio-select/pull/1210)), pero **todavía no sale en ninguna release** ([cheerio#5852](https://github.com/cheeriojs/cheerio/issues/5852), [cheerio-select#1305](https://github.com/cheeriojs/cheerio-select/issues/1305)). La fijación exacta y la capa de compatibilidad de `postinstall` aplican por adelantado esos mismos tres cambios en los dos builds, con `npm audit` en 0, prueba dedicada y fallo explícito si upstream cambia. Es un backport controlado de una corrección ya aceptada aguas arriba, no un fork ni un cambio improvisado; el fundamento y el criterio de retirada están en [docs/SEGURIDAD.md](docs/SEGURIDAD.md).

</details>

<details>
<summary>¿Necesito comprar una API key para que descargue música?</summary>

**No.** Las variables `YT_API_URL`, `YT_API_KEY`, `GINKO_API_KEY` y similares en `.env.example` son **opcionales** (servicios de terceros con cuota). La ruta gratis es `yt-dlp` + tu `cookies.txt` con `YTDL_ENABLED=1`. Déjalas vacías y no se usan.

</details>

### El bot en un hosting no descarga canciones, ¿qué hago?

**No está roto.** Es lo más común: YouTube, TikTok y varias APIs bloquean la IP de los hostings (Railway, Render, VPS baratos) y piden «Sign in to confirm you're not a bot». En tu casa suele funcionar sin más; en un servidor, no. **La solución gratis es subir tus cookies** (no necesitas ninguna API key de pago).

> [!IMPORTANT]
> **⚠️ Usa una cuenta secundaria, nunca la tuya**
> El archivo `cookies.txt` contiene tu **sesión iniciada**: equivale a una contraseña. Quien lo tenga puede entrar a esa cuenta de Google/YouTube.
> - Crea o usa una **cuenta «fake» o secundaria** solo para el bot e **inicia sesión en YouTube con ella**.
> - **No subas `cookies.txt` a GitHub ni lo compartas**; ya está en `.gitignore`, pero revisa antes de `git add .`.
> - Si se filtró, cierra sesión en esa cuenta y vuelve a generarlo.
> - Las cookies **caducan cada 1–2 meses**: cuando `.play` vuelva a fallar, repite los pasos.

**1) Extraer el `cookies.txt`**

Abre una ventana de incógnito en Chrome/Chromium, inicia sesión en [youtube.com](https://www.youtube.com) **con tu cuenta secundaria** e instala la extensión **[Get cookies.txt LOCALLY](https://chromewebstore.google.com/detail/get-cookiestxt-locally/cclelndahbckbenkjhflpdbgdldlbecc3f)**. Con YouTube abierto, haz clic en la extensión y pulsa **Export**: se descargará `cookies.txt`.

*Sin extensión:* en Termux o Linux, `yt-dlp --cookies-from-browser chrome https://www.youtube.com` (con la cuenta secundaria logueada).

**2) Activar la descarga en `.env`**

```env
YTDL_ENABLED=1
# COOKIES_FILE=./cookies.txt   # opcional: ./cookies.txt es el valor por defecto
```

Reinicia el bot si ya estaba corriendo.

**3) Subírselas al bot sin tocar el servidor**

En el chat con tu **número dueño**, envía `cookies.txt` **como documento** y ponle de pie de foto exactamente `.subircookies` (o responde al documento ya enviado con ese comando). El bot comprueba que pese menos de **256 KB** y que contenga dominios de YouTube/Google, lo guarda y te confirma con `✓ Cookies guardadas`.

Pruébalo con `.play <enlace de YouTube>` o con `.checkplay` (solo dueño): te dice si `yt-dlp` está instalado, si existe `cookies.txt` y si YouTube responde. Si falta `yt-dlp`, instálalo en el servidor (`pip install -U "yt-dlp[default]"` en Linux, o `pkg install yt-dlp` en Termux); en VPS también conviene tener `ffmpeg` (`apt install ffmpeg`). Si usas `yt-dlp` directo, están `.ytdlp <enlace> audio|mp3|fast` y `.play2 <enlace>`, que aprovechan el mismo archivo.

*Alternativa sin WhatsApp:* sube `cookies.txt` por SFTP al directorio donde está `index.js` (o usa `.subir cookies.txt | <contenido>`) y reinicia el bot.

<details>
<summary>Cookies de TikTok (opcional)</summary>

Si usas `.buscartiktok`, envía el archivo de cookies de TikTok como documento con el caption `.settiktokcookies`: se guarda en `cookies/tiktok_cookies.txt`. Igual: **solo cuenta secundaria** y nunca a GitHub.

</details>

---

## Menú y comandos

Envía `.menu` en WhatsApp para abrir el menú interactivo con botones de Levi-MD; si tu versión de WhatsApp no los soporta, llega en texto plano y funciona igual.

| Área | Ejemplos |
| --- | --- |
| **Menú e info** | `.menu`, `.menucat`, `.allmenu`, `.owner`, `.ping`, `.uptime`, `.version`, `.diag` |
| **Descargas** | `.play`, `.play2`, `.ytdlp`, `.tiktok`, `.instagram`, `.spotify`, `.apk` |
| **Cookies y diagnóstico (dueño)** | `.subircookies`, `.settiktokcookies`, `.checkplay` |
| **Grupos y moderación** | `.antiflood`, `.antibot`, `.antimidia`, `.approvejoin`, `.addmode`, `.vergrupo` |
| **Anuncios, sorteos y agenda** | `.addads`, `.giveaway`, `.schedule`, `.remind`, `.horarios` |
| **Dueño y privacidad** | `.admin_set`, `.setprefix`, `.backup`, `.restore`, `.logs`, `.enable`, `.disable` |
| **Anime y ocio** | `.hug`, `.kiss`, `.pat`, `.slap`, `.dance`, `.rw`, `.mine` |

El catálogo completo está en [docs/LITE.md](docs/LITE.md) y el mapa generado en [docs/MAPA.md](docs/MAPA.md). La disponibilidad de descargas depende de servicios externos.

---

## Modo Lite 24/7

Pensado para Termux y VPS de `512 MB–1 GB`. Con `npm run start:lite` ya vienes en perfil de bajo consumo:

```sh
npm run start:lite
# equivale a:
LITE_MODE=1 MENU_VIDEO=0 WEB_PANEL=0 YTDLP_AUTO_UPDATE=0 node --max-old-space-size=384 index.js
```

<details>
<summary>Variables del modo Lite</summary>

| Variable | Por defecto | Qué controla |
| --- | :---: | --- |
| `LITE_MODE` | `0` | `1` activa límites reducidos de caché/SQLite y desactiva cargas pesadas. |
| `WEB_PANEL` | `1` | `0` no abre el panel web Express (ahorra ~25–40 MB de RAM). |
| `MENU_VIDEO` | `1` | `0` manda el menú como imagen ligera en lugar de video `.mp4`. |
| `MENU_AUDIO` | `off` | `on` envía la nota de voz opcional del menú. |
| `YTDLP_AUTO_UPDATE` | `1` | `0` desactiva las comprobaciones periódicas de `yt-dlp`. |
| `WELCOME_CARD` | auto | `0` omite tarjetas gráficas de bienvenida (automático en Lite). |
| `SKIP_GROUP_FETCH` | auto | `1` evita precargar metadatos de grupos al arrancar (activo en Lite). |

</details>

---

<details>
<summary>Datos técnicos y verificación</summary>

Levi-MD (`v5.0.0`) está basado en Shin-MD (`v5.0.0`): **326** comandos únicos (`85` Shin + `241` Ginko) · **1048** entradas con aliases · **0** colisiones · **9** hooks `before` · árbol rastreado **~13.4 MiB** (sin los modelos de Kanshi, **~3.7 MiB**) · cachés LRU acotadas, GC cada `180 s`, planificador SQLite único (`15 s`). Requiere **Node.js >= 22.5** y **npm >= 10**; licencia `AGPL-3.0-only`.

```sh
npm test              # Suite completa (Node 22+)
npm run typecheck     # Verificación de tipos
npm run lint          # ESLint (0 errores)
npm run firma:check   # Verifica SHA256SUMS de shin.sh e install.sh
npm run test:termux   # Laboratorio reproducible de Termux sobre Linux
```

El laboratorio de Termux usa una carpeta temporal y simula variables del entorno en Linux; **no es un dispositivo Android real**, no vincula WhatsApp ni cambia los paquetes del sistema. Seguridad y cierre de avisos de `npm audit`: [docs/SEGURIDAD.md](docs/SEGURIDAD.md).

</details>

---

<div align="center">

[AGPL-3.0-only](LICENSE) · [NOTICE](NOTICE) · Basado en [Shin-MD](https://github.com/riokuroxi-svg/Shin-MD) por riokuroxi-svg

Grupo oficial: [chat.whatsapp.com/EIUm1G9DrrzB440yROjOEq](https://chat.whatsapp.com/EIUm1G9DrrzB440yROjOEq?s=cl&p=a&iam=2)

</div>

---

> **Nota de mantenimiento.** A partir de esta versión Levi-MD queda en
> mantenimiento: recibe correcciones de errores y de seguridad, y no añade
> funciones nuevas.
