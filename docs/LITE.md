# Levi-MD · Edición Lite y registro de cambios (`v4.0.0`)

Esta guía documenta la **Edición Lite** de Levi-MD (base Shin-MD v5.0.0): cómo funciona el perfil de bajo consumo `LITE_MODE`, las correcciones de estabilidad 24/7, la unificación de dueño, los **111 comandos** integrados/verificados y la limpieza de archivos multimedia.

---

## 1. Modo Lite (`LITE_MODE=1`) sin perder funciones

El perfil Lite **no elimina ningún comando**. Reduce picos de memoria y CPU mediante tres mecanismos implementados en `src/lib/lite-mode.js`:

1. **Carga perezosa (lazy loading)** de módulos pesados: `sharp`, `node-webpmux`, `jimp`, el servidor del panel web (`#server`) y `cardGenerator` solo se cargan en memoria cuando se invoca una función que los requiere.
2. **Desactivación opcional de tareas costosas** por defecto en Lite: video `.mp4` del menú, tarjetas gráficas de bienvenida, precarga masiva de metadatos de grupos al iniciar y comprobaciones automáticas de `yt-dlp`.
3. **Límites estrictos de cachés LRU y SQLite** (incluso en modo normal, para evitar caídas por falta de memoria en ejecuciones 24/7):

| Recurso | Modo normal (`LITE_MODE=0`) | Modo Lite (`LITE_MODE=1`) |
| --- | ---: | ---: |
| `msgStore` (máx. / TTL) | `600` · `30 min` | `250` · `15 min` |
| `signalCache` (máx. / TTL) | `2 000` · `300 s` | `500` · `180 s` |
| `retryCache` (máx. / TTL) | `1 500` · `1 800 s` | `500` · `900 s` |
| `dbMem` (máx. / TTL) | `1 200` · `8 min` | `400` · `3 min` |
| `sqliteCacheKB` (`PRAGMA cache_size`) | `-8 000` (~8 MB) | `-4 000` (~4 MB) |
| `metaCache` grupos (máx. / TTL) | `250` · `5 min` | `80` · `3 min` |
| `ttlCache` general (máx.) | `1 500` | `400` |
| `skipGroupFetch` | `false` | `true` |
| `skipWelcomeCard` | `false` | `true` |
| `skipMenuVideo` | `false` | `true` |
| `skipYtdlpAutoUpdate` | `false` | `true` |

### Arranque rápido

```sh
# Perfil Lite recomendado (tope de heap 384 MB, sin panel web ni video de menú)
npm run start:lite

# Perfil normal
npm start
```

El script `start:lite` en `package.json` ejecuta:

```sh
LITE_MODE=1 MENU_VIDEO=0 WEB_PANEL=0 YTDLP_AUTO_UPDATE=0 node --max-old-space-size=384 index.js
```

---

## 2. Estabilidad 24/7, rendimiento y seguridad

- **Cachés y memoria:** recolección periódica cada `180 s`, `WeakRef` en temporizadores de `cmds/economy/mine.js` y `.unref()` en temporizadores internos (`_horariosTimer`, planificador).
- **Socket y reconexión (`src/core/socket.js`):** limpieza de listeners WebSocket al reconectar, reintento seguro en `start()`, `engine.setSock`, pulso `watchdog.tick()` y parche `scripts/patch-baileys-retry.cjs` en `postinstall`.
- **Carga de comandos (`src/commands/loader.js`):** eliminada la invalidación innecesaria `?t=` en la carga inicial; invalidación selectiva de caché de prefijos (`invalidatePrefixCache`) tras `.setprefix`.
- **Eventos y router (`src/commands/router.js`, `cmds/events.js`):** guarda `_leviEventsAttached` contra registros duplicados, ejecución de hooks `before` incluso en medios sin texto/caption (para `antifoto`, `antivideo`, etc.) y soporte de reacciones en sorteos (`reactionMessage`).
- **Base de datos SQLite (`src/services/ginko-db.js`):** PRAGMAs de rendimiento/seguridad, validación de columnas `assertCol` contra inyección SQL y 17 columnas adicionales para moderación/configuración.
- **Planificador único (`src/lib/scheduler.js`):** un solo ciclo de `15 s` con `.unref()` respaldado en SQLite para anuncios (`ads`), sorteos (`giveaways` con `✅`/`🎉`), mensajes programados (`schedules`), recordatorios (`reminders`) y horarios de grupo (`horapg`).
- **Seguridad reforzada:**
  - Respaldos (`.backup` / `.restore`) con permisos `0o600`, validación estricta de nombre (`BACKUP_NAME_RE`) y `redactarSecretos` al mostrar registros (`.logs`).
  - `cmds/group/revoke.js` exige `groupOnly`, `isAdmin` y `botAdmin`.
  - `src/lib/reacciones-media.js` aplica lista blanca anti-SSRF, límite de descarga de `12 MB` y memoización de `_ffmpegPromise`.
  - Título limpio en `ranknazis` (`"Top malos (estrictos)"`).

---

## 3. Reconocimiento de dueño unificado

Los módulos `src/lib/owner-check.js`, `src/lib/owners.js`, `src/serialize.js`, `src/commands/context.js` y `src/commands/middleware/permissions.js` unifican `esElOwner`, `esOwner` y `esLid`:

- Resuelve identificadores `@lid` antes de evaluar permisos de dueño y aprende equivalencias automáticamente.
- Acepta formato humano, dígitos puros, sufijos `:device`, `participantAlt`/`senderPn`, `fromMe` y variantes móviles de México (`52` / `521`).
- Combina `OWNER_NUMBER` (en `.env`), `owner_jid` y `g_settings.owner`.
- **Configuración recomendada:** define `OWNER_NUMBER=<codigo_pais><numero>` en `.env` (archivo ignorado por Git) o ajústalo en vivo con `.admin_set +<codigo_pais><numero>`.

---

## 4. Catálogo de los 111 comandos integrados y verificados

Total en el bot: **326 comandos únicos** (`85` Shin + `241` Ginko), **1048 entradas con aliases** y **9 hooks `before`**.

### Reacciones anime (`44` — GIF→MP4 con respaldo de 3 fuentes)

`hug`, `kiss`, `pat`, `slap`, `punch`, `patear`, `poke`, `tickle`, `cuddle`, `bite`, `feed`, `nom`, `smile`, `wink`, `blush`, `smug`, `happy`, `angry`, `bored`, `cry`, `laugh`, `pout`, `baka`, `bonk`, `wave`, `nod`, `shrug`, `nope`, `thumbsup`, `handshake`, `handhold`, `highfive`, `dance`, `run`, `sleep`, `yawn`, `lurk`, `stare`, `think`, `facepalm`, `tableflip`, `shoot` (`disparar`), `yeet`, `peck`.

### Diversión y rankings (`12`)

`gay`, `feo`, `rankbromistas`, `rankgay`, `ranklindo`, `rankcornudos`, `ranknazis`, `rankotaku`, `ranklesbianas`, `rankinfieles`, `rankfieles`, `ranktherian`.

### Administración, moderación, privacidad y agenda (`55`)

- **Moderación avanzada (`cmds/group/modavanzada.js` + `cmds/moderacion.js`):** `antifoto`, `antivideo`, `antimidia`, `antigringo`, `antibot`, `antiflood`, `antimencion`, `antiporno`.
- **Anuncios y sorteos (`cmds/group/anuncios-sorteos.js`):** `addads`, `listads`, `rmads`, `sorteio`, `giveaway`.
- **Miembros e invitaciones (`cmds/group/miembros-extra.js` + `cmds/socket/` + `cmds/group/revoke.js`):** `revokeinvite`, `leavegroup`, `joingroup`, `joinrequests`, `approvejoin`, `rejectjoin`, `addmode`, `vergrupo`.
- **Configuración de grupo (`cmds/group/config-grupo.js`):** `ephemeral`, `disappearing`, `groupaddprivacy`, `abrirgp`, `fechargp`, `afgp`.
- **Privacidad de cuenta (`cmds/owner/privacidad.js`):** `block`, `unblock`, `privacy`, `blocklist`, `lastseenprivacy`, `onlineprivacy`, `pfpprivacy`, `statusprivacy`, `readreceiptprivacy`.
- **Administración del bot (`cmds/owner/admin-bot.js` y núcleo):** `admin_set`, `activar`, `desactivar`, `setprefix`, `setlang`, `settimezone`, `backup`, `restore`, `logs`, `ping`, `uptime`, `version`, `plugins`, `enable`, `disable`.
- **Programación (`cmds/utils/programacion.js`):** `schedule`, `remind`, `horarios`, `addhorapg`.

---

## 5. Depuración de multimedia y reducción del repositorio

Se realizó una limpieza de archivos huérfanos, inalcanzables, legados y duplicados byte a byte (`SHA-256`):

| Carpeta / métrica | Antes | Después | Reducción |
| --- | ---: | ---: | ---: |
| **Árbol rastreado total** | `19.42 MiB` (`20 361 108 B`) | `~7.24 MiB` | **`-62.7 %` (`-12.18 MiB`)** |
| `assets/` | `30` archivos (`14M`) | `7` archivos (`1.7M`) | `-23` archivos (`-87.9 %`) |
| `media/` | `9` archivos (`1.4M`) | `5` archivos (`1.2M`) | `-4` archivos (`-222 KiB`) |

### Los 27 archivos eliminados

- **10 huérfanos sin referencias (`9.04 MiB`):** `assets/bocchi-banner.png`, `assets/imagenes/levi-banner.png`, `assets/rioku-chibi.png`, `assets/banner-default.png`, `assets/levi-mascota.png`, `assets/imagenes/levi-avatar.jpg` (duplicado de `levi-menu-3.jpg`), `assets/brand/kaoruko-2.jpg`, `assets/rioku-chibi-card.jpg`, `assets/brand/kaoruko-1.jpg`, `assets/avatar-default.png`.
- **3 videos de menú inalcanzables (`2.20 MiB`):** `assets/video/menu-1.mp4`, `assets/video/menu-2.mp4`, `assets/video/menu-2-wide.mp4`.
- **9 imágenes legadas en `assets/brand/` (`465.5 KiB`):** `waguri-{main,pastel,invierno,pop}.jpg`, `offer-dashboard.jpg`, `menu-{neon,noche-ciudad,pastel}.png`, `shin-marca.png` (carpeta `assets/brand/` retirada).
- **4 obsoletos / duplicado en `media/` (`222.2 KiB`):** `media/audio-cover.jpg` (duplicado exacto de `media/covers/levi-cover-1.jpg`), `media/banners/banner-{day,night}.png`, `media/covers/shin-portada.png`.
- **1 duplicado del README (`278.0 KiB`):** `assets/levi-card.jpg` (redirigido a `assets/imagenes/levi-menu-1.jpg`, idéntico byte a byte).

### Los 12 archivos multimedia activos conservados

- `assets/imagenes/levi-menu-{1,2,3}.jpg` — portadas principales y por categoría de Levi.
- `assets/video/menu-1-wide.mp4`, `menu-cover.jpg`, `menu-thumb.jpg` — video panorámico y miniaturas de Foto Live.
- `assets/audio/menu-audio.ogg` — nota de voz opcional cuando `MENU_AUDIO=on`.
- `media/banners/banner-{day,night}.jpg` — banners de día y noche de Levi.
- `media/covers/levi-cover-{1,2,3}.jpg` — portadas embebidas en descargas MP3 (`.play`).

> **Nota sobre `.git/`:** La reducción aplica al árbol de trabajo, archivos ZIP y clones superficiales (`git clone --depth=1`). El historial antiguo de Git no se reescribió para evitar `force push` destructivos.

## 6. Presupuesto de disco (1 GB)

El bot lleva un **Disk Budget Guard** que arranca con él y vigila lo que puede
llenar el disco. Está en modo *shadow*: mide, registra y **no borra nada**. La
limpieza real se activa aparte, después de revisar el journal.

| Clase | Qué mide | Presupuesto |
|---|---|---|
| `play-audio` | `cache/play-audio` | 150 MB (el tope heredado era 350 MB) |
| `ytdlp` | `media/cache-ytdlp` | 150 MB (el tope heredado era 250 MB) |
| `tmp` | `tmp/`, `temp/`, `bin/.tmp` | 75 MB |
| `logs` | `logs/` | 50 MB |
| `global` | todo el disco | 80% del total |

El journal es JSONL y vive en `logs/disk-guard/journal.jsonl` (rota a 1 MB y
conserva tres copias; sus rotaciones no cuentan para el presupuesto de
`logs`). Cada línea tiene siempre los mismos campos:

```json
{"ts":"...","class":"play-audio","bytes":123,"action":"observe","reason":"ok","legacyExceeded":false,"freeBytes":456,"projectedFullHours":null,"budgetBytes":150,"legacyMaxBytes":350}
```

- `action` siempre es `observe`: en este modo el guardián no borra.
- `reason` es `ok`, `over_budget` o `scan_error`.
- `projectedFullHours` es `null` hasta que hay dos muestras con una tendencia
  de caída clara; no es un error.
- `LEVI_DISK_GUARD=0` lo apaga sólo para diagnosticar. La denylist (código,
  configuración, sesiones, bases, backups y `.fix`) vive en el código y no se
  puede desactivar desde la configuración.

## 7. Cambios de la versión 4.0.0

Versión alineada con la base Shin-MD v5.0.0. Los cambios de esta línea son los
siguientes y están todos en el código del repositorio:

### El bot ya no se queda «escribiendo…» sin contestar

El síntoma que reportaron usuarios: el chat mostraba el teclado encendido y el
mensaje no llegaba nunca. La causa era de plazo, no de red: el router cerraba
la presencia (`paused`) justo al terminar el handler, pero la respuesta todavía
estaba en la cola anti-ban (tope diario del warm-up, presupuesto de ritmo o una
reconexión en curso). El teclado se apagaba y el mensaje salía minutos después,
o no salía.

Ahora la presencia se enciende con el comando y se apaga **cuando la cola ya no
tiene trabajo pendiente**, con techo de tiempo para que nunca quede viva
(`src/lib/menu-kit/presencia.js`: `cerrarPresenciaTrasEnvio`).

### `.play` de vídeo ya no falla en un clon limpio

El cambio a `bin/.tmp` (porque `/tmp` no es de fiar en algunos hosts) asumía que
`bin/` existía. En un clon nuevo `bin/` está en `.gitignore` y no viene, así que
`mkdtempSync` reventaba con `ENOENT`. Ahora la carpeta se crea antes de usarla.

### Texto viejo de versión corregido

El menú, el README, `docs/MAPA.md`, `docs/LITE.md`, el panel web y los
User-Agent de las APIs internas dicen ya `4.0.0`. Los instaladores por versión
antigua (`v3.9.5`) no cambian: siguen funcionando como referencia histórica.
