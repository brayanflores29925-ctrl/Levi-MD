<div align="center">

<img src="docs/assets/levi-anim.svg" alt="Levi-MD — bot de WhatsApp" width="100%">

<img src="assets/imagenes/levi-menu-1.jpg" alt="Levi, la mascota del bot" width="340">

# Levi-MD · Edición Lite

**Bot de WhatsApp multidispositivo optimizado para operar 24/7 con bajo consumo de RAM, sin perder ni una sola función.**

[Novedades](#novedades-de-la-edición-lite) · [Modo Lite](#modo-lite-247) · [Instalación](#instalación) · [Comandos](#menú-y-comandos) · [Documentación](docs/INDICE.md) · [Termux](docs/TERMUX.md) · [Licencia](#licencia)

</div>

Levi-MD (`v4.0.0`) es un bot de WhatsApp multidispositivo basado en Shin-MD (`v4.0.0`). Conserva la identidad visual y las portadas de **Levi**, incorpora un **perfil Lite real (`LITE_MODE=1`)** para servidores económicos y Termux, estabiliza la ejecución continua 24/7 y reduce el peso del repositorio en más de un **62 %** eliminando archivos multimedia huérfanos y duplicados.

| Métrica | Estado actual |
| --- | --- |
| **Comandos cargados** | **253** comandos únicos · **912** entradas con aliases · **0** colisiones |
| **Perfil de arranque Lite** | `npm run start:lite` (tope de heap `384 MB`, **0** funciones eliminadas) |
| **Peso del árbol rastreado** | **~7.2 MiB** (antes `19.42 MiB` · **`-62.7 %`** tras limpiar 27 assets sin uso) |
| **Estabilidad 24/7** | Cachés LRU acotadas, GC cada `180 s`, planificador SQLite único (`15 s`) |
| **Base** | Shin-MD v4.0.0 · Node.js `>=22.5` · `AGPL-3.0-only` |

## Novedades de la edición Lite

- **Modo Lite sin recortes (`src/lib/lite-mode.js`):** acota cachés (`msgStore`, `signalCache`, `retryCache`, `metaCache`, `dbMem` y `sqliteCache`), difiere la carga de módulos pesados (`sharp`, `node-webpmux`, `jimp`, panel web Express y `cardGenerator`) hasta que un comando realmente los necesita, y permite desactivar video de menú, tarjetas de bienvenida y comprobaciones automáticas de `yt-dlp`.
- **Estabilidad 24/7 y corrección de fugas:** limpieza de listeners WebSocket al reconectar, reintento seguro en `start()`, parche de reintentos de Baileys (`patch-baileys-retry.cjs`), protección contra doble registro de eventos (`_leviEventsAttached`), temporizadores `.unref()` y liberación con `WeakRef` en economía.
- **Reconocimiento de dueño unificado:** soporta número estándar, formato humano, sufijo `:device`, identificadores `@lid` aprendidos, `participantAlt`/`senderPn`, `fromMe`, prefijos móviles de México (`52`/`521`) y configuración en caliente con `.admin_set`.
- **Planificador persistente en SQLite (`src/lib/scheduler.js`):** un único ciclo ligero de `15 s` gestiona anuncios periódicos, sorteos con reacción `✅`/`🎉`, mensajes programados, recordatorios y horarios de apertura/cierre de grupos.
- **Catálogo ampliado (111 comandos alineados):**
  - **44 reacciones anime** GIF→MP4 con respaldo de 3 fuentes, validación SSRF, tope de `12 MB` y `ffmpeg` memoizado.
  - **12 comandos de diversión y rankings** (incluyendo título sanitizado en `ranknazis`).
  - **55 comandos de administración**, moderación avanzada (8 filtros), anuncios y sorteos, gestión de solicitudes de ingreso, privacidad de la cuenta, respaldos `0o600` con redacción de secretos y programación.
- **Depuración de multimedia (`-12.18 MiB`):** eliminados 27 archivos huérfanos, videos 1:1/inalcanzables, restos legados y duplicados byte a byte; se conservan los **12 assets activos** de Levi en `assets/` y `media/`.

Consulta el detalle técnico completo, tablas de límites y lista íntegra de comandos en [**docs/LITE.md**](docs/LITE.md).

## Modo Lite 24/7

Para arrancar directamente en perfil de bajo consumo (ideal para Termux, VPS de `512 MB–1 GB` o paneles 24/7):

```sh
npm run start:lite
```

Equivale a iniciar con:

```sh
LITE_MODE=1 MENU_VIDEO=0 WEB_PANEL=0 YTDLP_AUTO_UPDATE=0 node --max-old-space-size=384 index.js
```

También puedes ajustar las variables en tu archivo `.env` (copiando `.env.example`):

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

## Requisitos

- **Node.js 22.5** o posterior (`node:sqlite` integrado), **npm 10** o posterior y **Git**.
- En Android, **Termux** de [F-Droid](https://f-droid.org/packages/com.termux/) o de su [repositorio oficial](https://github.com/termux/termux-app). No uses la versión antigua de Google Play.
- Acceso a internet y una cuenta de WhatsApp para vincular el dispositivo. Las funciones multimedia (reacciones MP4, stickers animados, audio) aprovechan `ffmpeg` si está instalado.

## Instalación

Para instalar la **rama `main`** actual en Termux o Linux:

```sh
curl -fsSL https://raw.githubusercontent.com/brayanflores29925-ctrl/Levi-MD/main/shin.sh | SHIN_VERSION=main sh
```

El instalador verifica la huella SHA-256 antes de ejecutar `install.sh`, prepara la instalación y solicita la vinculación. Revisa los scripts antes de ejecutarlos si necesitas auditarlos. La huella descargada del mismo repositorio detecta errores de transferencia, pero no sustituye una firma independiente.

Para descargar sin iniciar el bot inmediatamente:

```sh
curl -fsSL https://raw.githubusercontent.com/brayanflores29925-ctrl/Levi-MD/main/shin.sh | SHIN_VERSION=main sh -s -- --no-arrancar
```

### Instalación manual

```sh
git clone --depth=1 https://github.com/brayanflores29925-ctrl/Levi-MD.git
cd Levi-MD
cp .env.example .env
# Edita .env y coloca tu OWNER_NUMBER (sin + ni espacios)
npm ci
npm run start:lite   # Modo Lite 24/7 (o `npm start` para modo normal)
```

Consulta la [guía de Termux](docs/TERMUX.md) para detalles, laboratorio y solución de problemas. **No compartas tu `.env`, tokens, bases de datos ni los archivos de sesión.**

## Menú y comandos

Envía `.menu` en WhatsApp para abrir el menú interactivo. Las portadas y categorías utilizan las imágenes de Levi en `assets/imagenes/`; el nombre visible es **Levi-MD**. El menú incluye atribución a Shin-MD y se adapta al cliente de WhatsApp; si los botones no están disponibles, usa respaldo en texto.

| Área | Ejemplos destacados |
| --- | --- |
| **Menú e info** | `.menu`, `.menucat`, `.allmenu`, `.owner`, `.ping`, `.uptime`, `.version`, `.diag` |
| **Moderación avanzada** | `.antifoto`, `.antivideo`, `.antimidia`, `.antigringo`, `.antibot`, `.antiflood`, `.antimencion`, `.antiporno` |
| **Grupos y miembros** | `.joinrequests`, `.approvejoin`, `.rejectjoin`, `.addmode`, `.vergrupo`, `.abrirgp`, `.fechargp`, `.ephemeral`, `.revokeinvite` |
| **Anuncios, sorteos y agenda** | `.addads`, `.listads`, `.rmads`, `.giveaway`, `.sorteio`, `.schedule`, `.remind`, `.horarios`, `.addhorapg` |
| **Dueño y privacidad** | `.admin_set`, `.setprefix`, `.backup`, `.restore`, `.logs`, `.plugins`, `.enable`, `.disable`, `.block`, `.privacy` |
| **Anime (44 reacciones)** | `.hug`, `.kiss`, `.pat`, `.slap`, `.punch`, `.bonk`, `.shoot`, `.dance`, `.cuddle`, `.yeet`, `.peck`… |
| **Descargas, economía y ocio** | `.play`, `.play2`, `.apk`, `.rw`, `.mine`, `.warmup`, rankings y juegos |

La disponibilidad de descargas y animaciones depende de servicios externos. Revisa el catálogo completo en [docs/LITE.md](docs/LITE.md).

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

## Licencia

[AGPL-3.0-only](LICENSE). Consulta [NOTICE](NOTICE) para la atribución y los términos aplicables.

Basado en Shin-MD por riokuroxi-svg — https://github.com/riokuroxi-svg/Shin-MD

grupo oficial https://chat.whatsapp.com/EIUm1G9DrrzB440yROjOEq?s=cl&p=a&iam=2
