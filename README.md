<div align="center">

<img src="docs/assets/levi-anim.svg" alt="Levi-MD — bot de WhatsApp" width="100%">

<img src="assets/imagenes/levi-menu-1.jpg" alt="Levi, la mascota del bot" width="340">

# Levi-MD · Edición Lite

**Bot de WhatsApp multidispositivo optimizado para operar 24/7 con bajo consumo de RAM, sin perder ni una sola función.**

[Instalación rápida](#instalación-en-un-comando) · [Instalación manual](#instalación-manual) · [Preguntas frecuentes](#preguntas-frecuentes) · [Guía de cookies](#descargar-canciones-sin-keys-de-pago-guía-de-cookies) · [Menú y comandos](#menú-y-comandos) · [Documentación](docs/INDICE.md) · [Licencia](#licencia)

</div>

> **Si es tu primer bot:** no te asustes por la cantidad de archivos ni por los comandos. Solo necesitas **Node.js 22.5 o más**, **un número secundario de WhatsApp** y pegar **una línea** en la terminal. Lo demás lo hace el instalador. Y si algo falla, baja a [Preguntas frecuentes](#preguntas-frecuentes), donde están los problemas más comunes explicados paso a paso.

Levi-MD (`v4.0.0`) es un bot de WhatsApp multidispositivo basado en Shin-MD (`v4.0.0`). Conserva la identidad visual y las portadas de **Levi**, incorpora un **perfil Lite real (`LITE_MODE=1`)** para servidores económicos y Termux, estabiliza la ejecución continua 24/7 y reduce el peso del repositorio en más de un **62 %** eliminando archivos multimedia huérfanos y duplicados.

| Métrica | Estado actual |
| --- | --- |
| **Comandos cargados** | **253** comandos únicos · **912** entradas con aliases · **0** colisiones |
| **Perfil de arranque Lite** | `npm run start:lite` (tope de heap `384 MB`, **0** funciones eliminadas) |
| **Peso del árbol rastreado** | **~7.2 MiB** (antes `19.42 MiB` · **`-62.7 %`** tras limpiar 27 assets sin uso) |
| **Estabilidad 24/7** | Cachés LRU acotadas, GC cada `180 s`, planificador SQLite único (`15 s`) |
| **Base** | Shin-MD v4.0.0 · Node.js `>=22.5` · `AGPL-3.0-only` |

## Requisitos (lo único que necesitas antes de empezar)

- **Node.js 22.5 o posterior** y **npm 10 o posterior**. Si no lo tienes, instálalo desde [nodejs.org](https://nodejs.org/) (elige la versión **LTS**, que hoy ya cumple) o, en Android, usa **Termux** de [F-Droid](https://f-droid.org/packages/com.termux/) — no la versión vieja de Google Play.
- **Git** (en Termux: `pkg install git`).
- **Un número secundario de WhatsApp** para vincular el bot. Usa una cuenta aparte de la tuya: es la recomendación de siempre para bots, por si WhatsApp bloquea la sesión o hay que reinstalar.
- **Conexión a internet**. `ffmpeg` es opcional (mejora audio y stickers animados); `yt-dlp` es opcional y se usa para descargar canciones desde el servidor, como explicamos más abajo.

## Instalación en un comando

Abre **Termux** (o una terminal en tu servidor Linux) y pega **esta sola línea**:

```sh
curl -fsSL https://raw.githubusercontent.com/brayanflores29925-ctrl/Levi-MD/v4.0.0/shin.sh | sh
```

Eso descarga el instalador, baja el bot, instala las dependencias y te guía para **vincular WhatsApp** (escaneas un código QR con tu número secundario desde *Dispositivos vinculados*). Cuando termine, el bot ya está corriendo.

¿Quieres descargarlo primero **sin arrancarlo** todavía (por ejemplo para revisar los archivos o editar `.env` antes)? Añade `--no-arrancar` al final:

```sh
curl -fsSL https://raw.githubusercontent.com/brayanflores29925-ctrl/Levi-MD/v4.0.0/shin.sh | sh -s -- --no-arrancar
```

> **Modo auditor:** si prefieres revisar el instalador antes de ejecutarlo (recomendado si no conoces el origen del comando), descárgalo y léelo primero:
> ```sh
> curl -fsSL -o shin.sh https://raw.githubusercontent.com/brayanflores29925-ctrl/Levi-MD/v4.0.0/shin.sh
> less shin.sh
> sh shin.sh --dry-run   # comprueba la huella y dice qué haría, sin ejecutar
> ```
> El instalador sí comprueba la huella SHA-256 de `install.sh` contra `SHA256SUMS` antes de ejecutarlo, pero **no puede comprobarse a sí mismo**: esa huella detecta cortes o alteraciones en la transferencia, no sustituye a una revisión tuya. Nunca pegues comandos que no entiendas sin leerlos antes.

## Instalación manual

Si prefieres hacerlo paso a paso (recomendado si ya tienes costumbre con la terminal o quieres controlar cada etapa):

```sh
# 1) Descarga el bot
git clone --depth=1 https://github.com/brayanflores29925-ctrl/Levi-MD.git
cd Levi-MD

# 2) Crea tu archivo de configuración a partir del ejemplo
cp .env.example .env

# 3) Abre .env con un editor y pon tu número (solo dígitos, con código de país)
#    Ejemplo para México: OWNER_NUMBER=5215512345678
nano .env

# 4) Instala las dependencias
npm ci

# 5) Arranca en modo Lite (pensado para Termux y VPS pequeños)
npm run start:lite
```

En la primera arrancada aparecerá un **QR** en la terminal. Ábrelo con el WhatsApp de tu **cuenta secundaria** → *Dispositivos vinculados* → *Vincular un dispositivo*. Si el QR se vence, detén con `Ctrl+C` y vuelve a arrancar.

¿Modo normal en vez de Lite? Usa `npm start`. Para volver a arrancar más tarde, basta con `cd Levi-MD` y `npm run start:lite`.

| Variable de `.env` | Por defecto | Qué hace, en sencillo |
| --- | :---: | --- |
| `OWNER_NUMBER` | — | Tu número de dueño (solo dígitos, con código de país). También se cambia en vivo con `.admin_set`. |
| `OWNER_NAME` | `josue` | Nombre que muestra el comando `.owner`. |
| `LITE_MODE` | `0` | `1` baja el consumo de memoria; `npm run start:lite` ya lo activa por ti. |
| `WEB_PANEL` | `1` | `0` desactiva el panel web (ahorra ~25–40 MB de RAM). |
| `MENU_VIDEO` | `1` | `0` manda el menú como imagen ligera en lugar de video. |
| `YTDL_ENABLED` | `0` | `1` activa la descarga directa de YouTube; es lo que usan las cookies (ver guía abajo). |
| `BOT_PREFIX` | `.,/,!,#` | Símbolos que activan los comandos, por ejemplo `.menu`. |

La guía completa de Termux, incluido el laboratorio aislado, está en [docs/TERMUX.md](docs/TERMUX.md). **Nunca compartas tu `.env`, tus cookies, tus tokens ni la carpeta `Sessions/`.**

## Preguntas frecuentes

### ¿Cómo mando comandos al bot?

Escribe `.menu` en el chat de WhatsApp (o en el grupo donde está el bot). El punto `.` es el prefijo por defecto; puedes cambiarlo con `.setprefix`. Los comandos del dueño, como `.subircookies`, solo responden desde el número configurado en `OWNER_NUMBER`.

### El bot en un hosting no descarga las canciones, ¿qué hago?

Es lo más común y **no está roto**. Muchos hostings (Railway, Render, VPS baratos, servidores compartidos) tienen una IP que YouTube, TikTok o las APIs públicas bloquean o piden verificación. En tu casa suele funcionar sin más; en el hosting, no. Tienes tres salidas, de más sencilla a más completa:

1. **Sin pagar nada: sube tus cookies** siguiendo la [guía de cookies](#descargar-canciones-sin-keys-de-pago-guía-de-cookies) más abajo. Es la solución recomendada y **no necesita ninguna API key de pago**.
2. **Comprueba qué falta con `.checkplay`** (solo dueño): te dice si `yt-dlp` está instalado, si `cookies.txt` existe y si YouTube devuelve un enlace válido. Si dice `yt-dlp: no encontrado`, instálalo en tu servidor:
   ```sh
   pip install -U "yt-dlp[default]"
   # o: pipx install yt-dlp   /   pkg install yt-dlp en Termux
   ```
   y en `.env` pon `YTDL_ENABLED=1`. En VPS también conviene tener `ffmpeg` (`apt install ffmpeg` o `pkg install ffmpeg` en Termux).
3. **Si sigue fallando**, las cookies probablemente vencieron (duran 1–2 meses): exporta unas nuevas y vuelve a subirlas con `.subircookies`.

Si usas `yt-dlp` directo, también tienes el comando `.ytdlp <enlace> audio` (o `mp3`, `fast`) y `.play2 <enlace>`, que aprovechan el mismo `cookies.txt`.

### ¿Necesito comprar una API key para que descargue música?

**No.** Las variables `YT_API_URL`, `YT_API_KEY`, `GINKO_API_KEY` y similares en `.env.example` son **opcionales**: son servicios de terceros de pago o con cuota, y el bot funciona sin ellos. Para YouTube, la ruta gratuita es `yt-dlp` + tu `cookies.txt` con `YTDL_ENABLED=1`. Si dejas esas variables vacías, simplemente no se usan.

### ¿Qué número pongo en `OWNER_NUMBER`?

Solo dígitos, **sin `+`, sin espacios y sin `@s.whatsapp.net`**. Para México, por ejemplo `5215512345678` (o `525512345678`, el bot acepta ambos prefijos). Si te equivocas, el bot no te reconocerá como dueño; corrígelo en `.env` y reinicia, o usa `.admin_set` desde el chat.

### Se me cerró la sesión / me pide el QR otra vez

La sesión vive en la carpeta `Sessions/`. Si borras esa carpeta o el hosting la reinicia en cada despliegue, tendrás que escanear el QR de nuevo. En hostings con disco efímero, monta un volumen persistente para `Sessions/` y para `cookies.txt`.

### ¿Puedo usar mi WhatsApp personal?

Puedes, pero **no es recomendable**. Usa un número secundario: si WhatsApp suspende la sesión del bot o hay que re-vincular, tu chat personal no se ve afectado. Lo mismo aplica para las cookies: **usa siempre una cuenta secundaria**.

### El menú no sale o dice que faltan permisos

En grupos, dale al bot permisos de *Enviar mensajes* (y *Leer mensajes* si usas comandos de moderación). Si los botones no aparecen en tu versión de WhatsApp, el bot envía el menú en texto plano: funciona igual.

## Descargar canciones sin keys de pago: guía de cookies

Cuando el bot corre en un hosting y `.play` / `.play2` / `.ytdlp` fallan con «Sign in to confirm you're not a bot» o «no se pudo descargar», lo que pasa es que YouTube desconfía de la IP del servidor. Un `cookies.txt` de tu navegador le dice a YouTube *«esta descarga viene de una sesión iniciada»* y ya no te bloquea. **No cuesta nada y no requiere API keys.**

> ### ⚠️ Advertencia importante: usa una cuenta secundaria
> El `cookies.txt` contiene tu **sesión autenticada**: equivale a una contraseña de tu cuenta de Google/YouTube. Quien lo tenga, puede entrar a esa cuenta. Por eso:
> - **Crea o usa una cuenta secundaria** (una cuenta «fake» solo para el bot) y **inicia sesión en YouTube con ella** para exportar las cookies. **Nunca** exportes las cookies de tu cuenta personal ni de la que tiene tus compras, correo o datos importantes.
> - **No subas `cookies.txt` a GitHub ni lo compartas** por WhatsApp ni en foros. Ya está en `.gitignore` para que no se cuele en un commit; aun así, revísalo antes de hacer `git add .`.
> - Si sospechas que se filtró, **cierra sesión en esa cuenta secundaria** desde YouTube y vuelve a generar las cookies.
> - Las cookies **caducan cada 1–2 meses**: cuando `.play` vuelva a fallar, repite los pasos.

### Paso 1: preparar la cuenta y el navegador

1. En Chrome (o un navegador basado en Chromium), abre una **ventana de incógnito** e **inicia sesión en [youtube.com](https://www.youtube.com) con tu cuenta secundaria**. Si ya tenías tu cuenta personal abierta, cierra sesión primero para no mezclarlas.
2. Instala la extensión **[Get cookies.txt LOCALLY](https://chromewebstore.google.com/detail/get-cookiestxt-locally/cclelndahbckbenkjhflpdbgdldlbecc3f)** (es la que recomienda el propio comando del bot; hay alternativas parecidas como *cookies.txt*).
3. Con youtube.com abierto en esa cuenta, haz clic en la extensión y pulsa **Export** (o *Export cookies*). Se descargará un archivo llamado `cookies.txt` o `youtube.com_cookies.txt`.

> Si no quieres instalar extensiones: en Termux o Linux puedes usar `yt-dlp --cookies-from-browser chrome https://www.youtube.com` para generar el archivo, siempre con la cuenta secundaria logueada. En hosting sin navegador, la extensión en tu PC es la vía más fácil.

### Paso 2: activar la descarga directa en `.env`

Abre `.env` y deja estas dos líneas así:

```env
YTDL_ENABLED=1
# COOKIES_FILE=./cookies.txt   # opcional: ./cookies.txt es la ruta por defecto
```

Reinicia el bot si ya estaba corriendo para que lea el cambio.

### Paso 3: subir las cookies al bot con el comando integrado (lo más fácil)

**No hace falta tocar la carpeta del servidor a mano.** El bot ya trae el comando `.subircookies` (también `.cookies` o `.ytcookies`), solo para el dueño:

1. En el chat de WhatsApp con tu **número dueño**, envía el archivo `cookies.txt` **como documento** (no como imagen ni texto pegado) y ponle de **pie de foto (caption)** exactamente:
   ```
   .subircookies
   ```
2. También funciona al revés: responde al documento ya enviado con `.subircookies`.
3. El bot valida que el archivo pese menos de **256 KB** y que contenga dominios de YouTube/Google, lo guarda como `cookies.txt` en la raíz del bot y te confirma con `✓ Cookies guardadas`.

Pruébalo después con `.play <enlace de YouTube>` o con `.checkplay`: si todo está en ✅, ya descarga sin ninguna key de pago.

**Alternativa si no puedes enviar el documento por WhatsApp:** sube `cookies.txt` por FTP/SFTP al mismo directorio donde está `index.js` (o usa el comando de dueño `.subir cookies.txt | <contenido>`), y reinicia el bot. El archivo **nunca** debe subirse al repositorio.

### Cookies de TikTok (opcional)

Si además usas `.buscartiktok`, el bot trae `.settiktokcookies`: envía el archivo de cookies de TikTok como documento con el caption `.settiktokcookies` (o respóndelo con ese comando) y lo guarda en `cookies/tiktok_cookies.txt`. Igual que antes: **solo con una cuenta secundaria**, y ese archivo tampoco se sube a GitHub.

## Menú y comandos

Envía `.menu` en WhatsApp para abrir el menú interactivo. Las portadas y categorías utilizan las imágenes de Levi en `assets/imagenes/`; el nombre visible es **Levi-MD**. El menú incluye atribución a Shin-MD y se adapta al cliente de WhatsApp; si los botones no están disponibles, usa respaldo en texto.

| Área | Ejemplos destacados |
| --- | --- |
| **Menú e info** | `.menu`, `.menucat`, `.allmenu`, `.owner`, `.ping`, `.uptime`, `.version`, `.diag` |
| **Descargas** | `.play`, `.play2`, `.ytdlp`, `.tiktok`, `.instagram`, `.spotify`, `.apk` |
| **Cookies y diagnóstico (dueño)** | `.subircookies`, `.settiktokcookies`, `.checkplay` |
| **Moderación avanzada** | `.antifoto`, `.antivideo`, `.antimidia`, `.antigringo`, `.antibot`, `.antiflood`, `.antimencion`, `.antiporno` |
| **Grupos y miembros** | `.joinrequests`, `.approvejoin`, `.rejectjoin`, `.addmode`, `.vergrupo`, `.abrirgp`, `.fechargp`, `.ephemeral`, `.revokeinvite` |
| **Anuncios, sorteos y agenda** | `.addads`, `.listads`, `.rmads`, `.giveaway`, `.sorteio`, `.schedule`, `.remind`, `.horarios`, `.addhorapg` |
| **Dueño y privacidad** | `.admin_set`, `.setprefix`, `.backup`, `.restore`, `.logs`, `.plugins`, `.enable`, `.disable`, `.block`, `.privacy` |
| **Anime (44 reacciones)** | `.hug`, `.kiss`, `.pat`, `.slap`, `.punch`, `.bonk`, `.shoot`, `.dance`, `.cuddle`, `.yeet`, `.peck`… |
| **Economía y ocio** | `.apk`, `.rw`, `.mine`, `.warmup`, rankings y juegos |

La disponibilidad de descargas y animaciones depende de servicios externos. Revisa el catálogo completo en [docs/LITE.md](docs/LITE.md).

## Modo Lite 24/7

Para arrancar directamente en perfil de bajo consumo (ideal para Termux, VPS de `512 MB–1 GB` o paneles 24/7):

```sh
npm run start:lite
```

Equivale a iniciar con:

```sh
LITE_MODE=1 MENU_VIDEO=0 WEB_PANEL=0 YTDLP_AUTO_UPDATE=0 node --max-old-space-size=384 index.js
```

También puedes ajustar las variables en `.env`:

| Variable | Por defecto | Qué controla |
| --- | :---: | --- |
| `OWNER_NUMBER` | — | Tu número personal de WhatsApp (solo dígitos, con código de país). También configurable en vivo con `.admin_set`. |
| `OWNER_NAME` | `josue` | Nombre visible del dueño en `.owner`. |
| `LITE_MODE` | `0` | `1` activa límites reducidos de caché/SQLite y desactiva cargas pesadas por defecto. |
| `WEB_PANEL` | `1` | `0` evita abrir el panel web Express (ahorra ~25–40 MB de RAM). |
| `MENU_VIDEO` | `1` | `0` envía el menú con imagen ligera en lugar de video `.mp4`. |
| `MENU_AUDIO` | `off` | `on` envía la nota de voz opcional del menú (`assets/audio/menu-audio.ogg`). |
| `YTDLP_AUTO_UPDATE` | `1` | `0` desactiva comprobaciones periódicas de actualización de `yt-dlp`. |
| `WELCOME_CARD` | auto | `0` omite la generación de tarjetas gráficas de bienvenida (en `LITE_MODE=1` se omite automáticamente). |
| `SKIP_GROUP_FETCH` | auto | `1` evita precargar metadatos de todos los grupos al arrancar (activo por defecto en `LITE_MODE=1`). |
| `BOT_PREFIX` | `.,/,!,#` | Prefijos aceptados separados por coma (modificable en vivo con `.setprefix`). |

## Pruebas y verificación

```sh
npm test              # Suite completa de pruebas (Node 22+)
npm run typecheck     # Verificación de tipos (tsc)
npm run lint          # Análisis estático (eslint)
npm run mapa          # Regenera docs/MAPA.md con la estructura actual
npm run firma:check   # Verifica SHA256SUMS de shin.sh e install.sh
npm run test:termux   # Laboratorio reproducible de Termux sobre Linux
```

El laboratorio de Termux usa un directorio temporal y simula las variables del entorno en Linux; **no es un dispositivo Android real**. No vincula WhatsApp ni cambia los paquetes del sistema.

## Seguridad

Cómo se cerraron los avisos de `npm audit` (overrides y adaptación de `cheerio-select`) y qué precauciones tomar con las cookies está explicado en [docs/SEGURIDAD.md](docs/SEGURIDAD.md).

## Licencia

[AGPL-3.0-only](LICENSE). Consulta [NOTICE](NOTICE) para la atribución y los términos aplicables.

Basado en Shin-MD por riokuroxi-svg — https://github.com/riokuroxi-svg/Shin-MD

grupo oficial https://chat.whatsapp.com/EIUm1G9DrrzB440yROjOEq?s=cl&p=a&iam=2
