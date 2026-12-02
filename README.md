<div align="center">

<img src="docs/assets/levi-anim.svg" alt="Levi-MD — bot de WhatsApp multi-device" width="100%">

<br>

<img src="assets/levi-card.jpg" alt="Levi, la mascota del bot" width="340">

<br>

[![Typing SVG](https://readme-typing-svg.demolab.com?font=Fira+Code&weight=600&size=22&pause=1200&color=25D366&center=true&vCenter=true&width=620&lines=El+bot+que+no+se+cae+y+no+borra+tu+sesi%C3%B3n;224+comandos+%C2%B7+766%2F766+pruebas+%C2%B7+anti-ban;Sobre+el+n%C3%BAcleo+de+Shin-MD+(AGPL-3.0))](https://github.com/brayanflores29925-ctrl/Levi-MD)

![Comandos](https://img.shields.io/badge/comandos-224-25D366?style=for-the-badge&labelColor=0B1512)
![Pruebas](https://img.shields.io/badge/pruebas-766%2F766-EE3D86?style=for-the-badge&labelColor=0B1512)
![Node](https://img.shields.io/badge/node-%E2%89%A5%2022.5-339933?style=for-the-badge&labelColor=0B1512)
![Baileys](https://img.shields.io/badge/baileys-7.0.0--rc14-2F1A24?style=for-the-badge&labelColor=0B1512)
![Licencia](https://img.shields.io/badge/licencia-AGPL--3.0--only-EE3D86?style=for-the-badge&labelColor=0B1512)

<sub>

**[Instalar](#-instalación-en-un-comando)** ·
**[Comandos](#-los-224-comandos)** ·
**[Botones](#-botones-y-el-aviso-actualizar-whatsapp)** ·
**[Arte](#-arte-del-bot)** ·
**[Problemas](#-si-algo-no-funciona)** ·
**[Guía cero-JS](LEEME-BRAYAN.md)**

</sub>

</div>

---

## 🧩 Qué es esto

Un bot de WhatsApp que se vincula como **dispositivo secundario** —sin API
oficial, sin cuenta de empresa, sin tarjeta— con **224 comandos**: menús con
botones nativos, economía con base de datos, gacha, stickers, descargas
(YouTube, TikTok, Instagram, Spotify…) y moderación de grupos.

Corre sobre el núcleo de **[Shin-MD](https://github.com/riokuroxi-svg/Shin-MD)**
de **riokuroxi-svg**, que aporta el motor anti-ban, la cola de envío y la base de
comandos. Este repositorio le pone la marca Levi, el arte y los arreglos de
abajo.

| | |
|---|---|
| **Comandos** | 224 únicos · 840 nombres con alias · 18 categorías |
| **Pruebas** | 766/766 pruebas en 82 archivos |
| **Node** | ≥ 22.5 |
| **Datos** | SQLite con respaldo JSON automático |
| **Licencia** | AGPL-3.0-only |

## ⚡ Instalación en un comando

La forma recomendada es el arranque de **Levi-MD**, no clonar el repositorio a
mano. Descarga una versión concreta, comprueba su huella SHA-256, instala lo que
falte, deja el comando `shin` en el PATH y arranca el bot:

```bash
curl -fsSL https://raw.githubusercontent.com/brayanflores29925-ctrl/Levi-MD/v3.9.5/shin.sh | sh
```

**Android (Termux).** Instala Termux desde
[F-Droid](https://f-droid.org/packages/com.termux/) —la versión de Play Store
está abandonada— y pega la orden anterior. El instalador reconoce Termux,
instala Node/git si hacen falta, comprueba los parches del conector y activa el
*wakelock* si puede.

**Servidor (VPS).** El mismo comando. Después, para dejarlo como servicio:

```bash
shin service              # systemd; usa --print para ver la unidad antes
```

### Vincular WhatsApp

La primera vez se pide el **número del bot** (el secundario, no tu número
personal). Después aparece un **código de 8 caracteres**:

1. En el teléfono del bot: **Ajustes → Dispositivos vinculados → Vincular un
   dispositivo → Vincular con número de teléfono**.
2. Escribe el código. Si caduca, vuelve a arrancar con `shin --code`.
3. En `.env`, pon **tu número personal** en `OWNER_NUMBER` (solo dígitos, sin
   `+`), reinicia y escríbele `.menu` desde tu número.

El número se pregunta una sola vez; la sesión queda en `Sessions/Owner/auth.db`.
En un servicio sin terminal, define `PAIRING_NUMBER=521...` en `.env` antes de
arrancar. Ya no se usa QR para vincular: el código funciona igual en un móvil,
un VPS y un contenedor.

### El comando `shin`

El instalador lo deja en el PATH para no tener que recordar rutas:

| Quiero… | Comando |
|---|---|
| arrancar el bot | `shin` |
| arrancar pidiendo el código | `shin --code` |
| actualizar y arrancar | `shin update` |
| reparar y arrancar | `shin repair` |
| comprobar la instalación | `shin verify` |
| ver un diagnóstico completo | `shin doctor` |
| dejarlo como servicio | `shin service` |
| desinstalar conservando mis datos | `shin uninstall` |

`--update` no toca `.env`, `Sessions/` ni `data/`: antes de moverse hace un
respaldo consistente de la base y, si la versión nueva no supera las
comprobaciones, vuelve a la anterior. Para fijar una versión concreta:

```bash
bash ~/Levi-MD/install.sh --update --version v3.9.5
```

### Modo auditor: bajar los archivos antes de ejecutar

El comando de una línea comprueba el instalador y su arranque. Si además
quieres leerlos tú antes, descarga **los tres** archivos (el `SHA256SUMS` de la
release firma tanto `install.sh` como `shin.sh`):

```bash
mkdir -p ~/levi-instalador && cd ~/levi-instalador
for f in install.sh shin.sh SHA256SUMS; do
  curl -fsSLO "https://raw.githubusercontent.com/brayanflores29925-ctrl/Levi-MD/v3.9.5/$f"
done
sha256sum -c SHA256SUMS && bash install.sh --version v3.9.5
```

Si falta `shin.sh`, `sha256sum -c` falla con «No such file or directory» y el
`&&` impide instalar: es deliberado. Descarga los tres y vuelve a comprobar.

> **Usa un número secundario.** Ningún bot es inmune a un baneo: la diferencia
> es cuánto tarda en pasar. No arriesgues tu cuenta personal.

## 🎛️ Configuración que importa

Todo vive en `.env`. El instalador lo crea desde `.env.example` si no existe.
Estas son las claves que de verdad cambian el comportamiento:

| Variable | Por defecto | Para qué |
|---|---|---|
| `OWNER_NUMBER` | — | **Tu** número personal (el dueño). Solo dígitos, sin `+` |
| `OWNER_NAME` | `Levi-Bot` | Nombre que aparece en `.owner` |
| `OWNERS` / `CREATORS` | — | Más dueños. `CREATORS` además admite nombres: `521...:Nombre` |
| `PAIRING_NUMBER` | — | Número del bot para servicios sin terminal; fuerza `--code` |
| `BOT_PREFIX` | `.` | Prefijo de comandos. Admite varios separados por coma |
| `WA_SAFE_MODE` | `1` | **Déjalo en 1**: degrada a texto lo que los WhatsApp viejos no pintan |
| `WA_CAPAS` | `auto` | Nivel de mensajes: `auto`, `completo`, `tarjeta` o `texto` |
| `WA_ALLOW_TIPOS` | vacío | Excepciones puntuales: `eventMessage,albumMessage` |
| `WA_BOT_NODE` | `0` | Marca los mensajes como «de un bot de IA». **Mejor en 0** |
| `RICH_EXTRA` | `0` | Trucos estéticos. **Señal detectable: riesgo de ban** |
| `MENU_STYLE` / `MENU_IMAGE` | `auto` / — | Estilo del menú e imagen forzada |
| `NUMBER_PROFILE` | `veterano` | Ritmo del número: `nuevo`, `veterano` o `auto` (sólo manda con `SLOW_MODE=1`) |
| `SLOW_MODE` | sin definir | Sin definir: modo rápido (40 ms entre mensajes). Con `1`: 700 ms si el número es veterano, 1500 ms si es nuevo |
| `WARMUP_START_MSGS` / `WARMUP_MAX_MSGS` | `20` / `2000` | Tope diario inicial y final del warm-up en modo lento; en modo rápido el tope arranca en 50.000 y sube a 100.000 |
| `WARMUP` | activado | `off` quita el tope diario, **no** la espera entre mensajes |
| `GEMINI_KEY` / `GEMINI_MODEL` | — / `gemini-flash-latest` | Clave para `.ai` y `.deepseek`; el resto del bot no la necesita |
| `LOG_LEVEL` | `info` | `debug` muestra más detalle |
| `PORT` / `PANEL_PASSWORD` | `3000` / — | Panel web. Para exponerlo (`LOOPBACK=0`) la contraseña es obligatoria |

La referencia completa, incluidas las opciones de descargas y mantenimiento,
está en [`.env.example`](.env.example).

## 📚 Los 224 comandos

Escribe `.menu` dentro de WhatsApp. También tienes `.menucat` para elegir una
categoría y `.allmenu` para ver la lista entera en texto.

| Comando | Qué hace |
|---|---|
| `.menu` / `.menucat` / `.allmenu` | menú con botones nativos, por categorías y completo |
| `.ping` / `.health` / `.diag` | latencia, salud del bot y diagnóstico de conexión/dueño |
| `.diag botones` | manda una tarjeta de prueba y avisa si el envío salió |
| `.play` · `.play2` · `.tiktok` · `.instagram` · `.spotify` | descargas con audio, vídeo y portada |
| `.sticker` · `.emojimix` · `.attp` · `.stiksound` | stickers normales, mezclados, animados y con sonido |
| `.daily` · `.work` · `.balance` · `.casino` | economía con base de datos |
| `.rw` · `.claim` · `.harem` | gacha: tirar, reclamar y ver tu colección |
| `.ai` · `.deepseek` · `.google` · `.clima` | consultas con IA y utilidades sin clave |

<details>
<summary><b>👑 Lo que puede hacer el dueño</b></summary>

`.setpfp` (foto, respondiendo a una imagen) · `.setname Corto/Largo` ·
`.setstatus` · `.setchannel <enlace>` · `.setprefix` · `.self` (modo privado) ·
`.restart` · `.resetsignal` (renueva llaves Signal sin desvincular) ·
`.addowner` / `.delowner` · `.subir` · `.exec`

</details>

El catálogo completo se genera desde el cargador de comandos del bot: si un
comando cambia de nombre, alias o descripción, `npm run docs:web` lo actualiza
aquí y en la página web.

<!-- CATALOGO:INICIO -->
<details>
<summary><b>⭐ Núcleo</b> · 8 comandos</summary>

| Comando | Alias | Qué hace |
|---|---|---|
| `.cache` | `limpiarcache`, `clearcache` | Ver y limpiar la caché del bot (temp, yt-dlp, play/mp3). |
| `.health` | `statsbot`, `salud` | Ver la salud del bot (RAM, uptime, yt-dlp/ffmpeg y errores recientes). |
| `.infobot` | `botinfo` | Obtener información del bot. |
| `.invite` | `invitar` | Invitar el bot a un grupo. |
| `.lid` | `miid`, `identidad` | Muestra cómo ve el bot tu identidad (teléfono y LID). |
| `.report` | `reporte`, `sug`, `suggest` | Enviar una sugerencia a los moderadores. |
| `.status` | `estado` | Ver el estado del bot. |
| `.warmup` | `tope`, `limite`, `limit` | Muestra el tope diario de mensajes del warm-up anti-ban |

</details>

<details>
<summary><b>💡 Información</b> · 9 comandos</summary>

| Comando | Alias | Qué hace |
|---|---|---|
| `.allmenu` | `fullmenu`, `am`, `comandos`, `allcommands` | Muestra la lista completa de todos los comandos organizados por categorías |
| `.creadores` | `creators`, `owners`, `creadoresdelbot` | Muestra el dueño y los creadores del bot como tarjetas de contacto |
| `.demo` | `showcase`, `carousel`, `reels`, `demostracion` | Muestra la suite estética e interactiva de Levi-Bot 🎠 |
| `.menu` | `help`, `ayuda`, `h`, `menupanel` | Muestra el menú principal de Levi-MD |
| `.menucat` | `mc`, `category`, `cat`, `categorias`, `categoria` | Muestra los módulos y comandos de una categoría |
| `.owner` | `creator`, `creador`, `padre` | Muestra al owner del bot |
| `.ping` | `p`, `speed`, `latencia` | Muestra la velocidad de respuesta y estado del sistema |
| `.runtime` | `uptime` | Estado y tiempo de actividad del bot |
| `.terminos` | `terms`, `licencia` | Términos de licencia (AGPL-3.0) y atribución |

</details>

<details>
<summary><b>👑 Dueño</b> · 13 comandos</summary>

| Comando | Alias | Qué hace |
|---|---|---|
| `.addowner` | `addcreador`, `agregarowner`, `addcreator` | Añade a alguien a la lista de dueños/creadores del bot |
| `.botones` | `boton`, `capacidades` | Decide qué tipo de mensajes recibe este chat (tarjetas, sin cabecera o texto). |
| `.compat` | `diagnostico` | Manda cuatro mensajes de prueba para ver cuál no lee tu WhatsApp. |
| `.delowner` | `delcreador`, `quitarowner`, `delcreator` | Quita de la lista a alguien añadido con .addowner |
| `.diag` | `quien`, `quiensoy` | Explica cómo ve WhatsApp al remitente y si el bot lo reconoce como dueño. |
| `.ex` | `e` | Ejecutar código JavaScript en el bot. |
| `.fix` | `update` | Actualizar el código desde GitHub y recargar los comandos. |
| `.r` | — | Ejecutar comandos del sistema. |
| `.resetsignal` | `fixsignal`, `clearsenderkeys` | Renueva las llaves Signal del grupo (o todas) sin desvincular el bot |
| `.restart` | — | Reiniciar el bot. Si no hay supervisor, lo levanta solo. |
| `.setmenu` | `menuvariant`, `menustyle`, `cambiarmenu` | Configura el estilo visual y la variante activa del menú principal |
| `.subir` | `upload`, `escribir` | Escribe/actualiza un archivo del bot sin tocar Termux |
| `.subircookies` | `cookies`, `ytcookies` | Sube tu cookies.txt de YouTube enviándolo como documento |

</details>

<details>
<summary><b>🔌 Socket / dueño</b> · 18 comandos</summary>

| Comando | Alias | Qué hace |
|---|---|---|
| `.bots` | `sockets` | Ver el número de bots activos. |
| `.code` | `qr`, `serbot`, `jadibot` | Gestionar y vincular subbots por código o QR. |
| `.join` | `unir` | Unir el bot a un grupo. |
| `.leave` | `salir` | Salir de un grupo. |
| `.logout` | — | Cerrar sesión del bot. |
| `.reload` | — | Recargar la sesión del bot. |
| `.self` | — | Hacer privado o público tu bot. |
| `.setbanner` | `setbotbanner` | Cambiar el banner del menú. |
| `.setbotcurrency` | `setcurrency` | Cambiar la moneda del bot. |
| `.setbotname` | `setname` | Cambiar el nombre del bot. |
| `.setbotowner` | `setowner` | Cambiar el dueño del bot. |
| `.setchannel` | `setbotchannel` | Cambiar el canal del bot. |
| `.seticon` | `setboticon` | Cambiar el ícono del bot. |
| `.setimage` | `setpfp` | Cambiar la imagen de perfil del bot. |
| `.setlink` | `setbotlink` | Cambiar el enlace del bot. |
| `.setprefix` | `setbotprefix` | Cambiar el prefijo del bot. |
| `.setstatus` | — | Cambiar el estado del bot. |
| `.setusername` | — | Cambiar el nombre de usuario del bot. |

</details>

<details>
<summary><b>💰 Economía</b> · 29 comandos</summary>

| Comando | Alias | Qué hace |
|---|---|---|
| `.adventure` | `aventura` | Ir de aventuras para ganar coins. |
| `.apostar` | `casino` | Apostar coins en el casino. |
| `.balance` | `bal`, `coins`, `bank` | Ver cuantos coins tienes. |
| `.cazar` | `hunt` | Cazar animales para ganar coins. |
| `.cf` | `flip`, `coinflip` | Apostar coins en un cara o cruz. |
| `.cofre` | `coffer` | Reclamar tu cofre diario. |
| `.crime` | `crimen` | Ganar coins rápido. |
| `.daily` | `diario`, `recompensa`, `gratis` | Reclamar tu recompensa diaria. |
| `.dep` | `deposit`, `d`, `depositar` | Depositar tus coins en el banco. |
| `.dungeon` | `mazmorra` | Explorar mazmorras para ganar coins. |
| `.economyboard` | `eboard`, `baltop` | Ver el ranking de usuarios con más coins. |
| `.givecoins` | `pay`, `coinsgive` | Dar coins a un usuario. |
| `.heal` | `curar`, `pocion`, `potion` | Curar salud para salir de aventuras. |
| `.infoeconomy` | `cooldowns`, `economyinfo`, `einfo` | Ver tu información de economía y cooldowns. |
| `.math` | `mates` | Iniciar un juego de matemáticas. |
| `.mine` | `minar`, `excavar` | Realizar trabajos de minería y ganar coins. |
| `.monthly` | `mensual` | Reclamar tu recompensa mensual. |
| `.pescar` | `fish` | Ganar coins pescando. |
| `.ppt` | — | Jugar piedra, papel o tijera con el bot. |
| `.ritual` | `invoke`, `invocar` | Hacer ritos de invocación. |
| `.robar` | `steal`, `rob` | Intentar robar coins a un usuario. |
| `.rt` | `roulette`, `ruleta` | Apostar coins en una ruleta. |
| `.shop` | `tienda`, `buy`, `comprar`, `inventory`, `inv`, `inventario` | Ver la tienda del bot. |
| `.slot` | — | Apostar coins en el casino. |
| `.slut` | `prostituirse` | Ganar coins con trabajos de riesgo. |
| `.transfer` | `transferir`, `enviarcoins` | Transferir monedas 💸 |
| `.w` | `work`, `chambear`, `trabajar` | Ganar coins trabajando. |
| `.weekly` | `semanal` | Reclamar tu recompensa semanal. |
| `.withdraw` | `with`, `retirar` | Retirar tus coins del banco. |

</details>

<details>
<summary><b>🎴 Gacha</b> · 24 comandos</summary>

| Comando | Alias | Qué hace |
|---|---|---|
| `.buyc` | `buycharacter`, `buychar` | Comprar un personaje en venta. |
| `.charimage` | `waifuimage`, `cimage`, `wimage` | Ver una imagen aleatoria de un personaje. |
| `.charinfo` | `winfo`, `waifuinfo` | Ver información de un personaje. |
| `.claim` | `c`, `reclamar` | Reclamar un personaje. |
| `.delchar` | `deletewaifu`, `delwaifu` | Eliminar un personaje reclamado. |
| `.delclaimmsg` | `resetclaimmsg` | Restablecer el mensaje al reclamar un personaje. |
| `.deletefav` | `delfav` | Borrar tu claim favorito. |
| `.favtop` | `favoritetop`, `favboard` | Ver el top de personajes favoritos. |
| `.gachainfo` | `ginfo`, `infogacha` | Ver tu información de gacha. |
| `.giveallharem` | — | Regalar todos tus personajes a otro usuario. |
| `.givechar` | `givewaifu`, `regalar` | Regalar un personaje a otro usuario. |
| `.harem` | `waifus`, `claims` | Ver tus personajes reclamados. |
| `.removesale` | `removerventa` | Eliminar un personaje en venta. |
| `.robwaifu` | `robarwaifu` | Robar un personaje a otro usuario. |
| `.rollwaifu` | `rw`, `roll` | Waifu o husbando aleatorio. |
| `.sell` | `vender` | Poner un personaje a la venta. |
| `.serieinfo` | `ainfo`, `animeinfo` | Información de un anime. |
| `.serielist` | `slist`, `animelist` | Listar series del bot. |
| `.setclaim` | `setclaimmsg` | Modificar el mensaje al reclamar un personaje. |
| `.setfav` | `setfavourite` | Establecer tu claim favorito. |
| `.trade` | `intercambiar` | Intercambiar un personaje con otro usuario. |
| `.vote` | `votar` | Votar por un personaje para subir su valor. |
| `.waifusboard` | `waifustop`, `topwaifus`, `wtop` | Ver el top de personajes con mayor valor. |
| `.wshop` | `haremshop`, `tiendawaifus` | Ver los personajes en venta. |

</details>

<details>
<summary><b>🪪 Perfil</b> · 14 comandos</summary>

| Comando | Alias | Qué hace |
|---|---|---|
| `.afk` | — | Activar el modo ausente (AFK). |
| `.delbirth` | — | Borrar tu fecha de cumpleaños. |
| `.deldescription` | `deldesc` | Eliminar tu descripción de perfil. |
| `.delgenre` | — | Eliminar tu género del perfil. |
| `.delpasatiempo` | `removehobby` | Eliminar tu pasatiempo del perfil. |
| `.divorce` | — | Divorciarte de tu pareja. |
| `.lboard` | `lb`, `leaderboard` | Top de usuarios con más experiencia. |
| `.level` | `lvl`, `nivel`, `xp` | Ver tu nivel y experiencia actual con tarjeta gráfica. |
| `.marry` | `casarse` | Casarte con alguien. |
| `.profile` | `perfil` | Ver tu perfil con tarjeta gráfica personalizada de estadísticas. |
| `.setbirth` | — | Establecer tu fecha de cumpleaños. |
| `.setdescription` | `setdesc` | Establecer tu descripción de perfil. |
| `.setgenre` | — | Establecer tu género. |
| `.setpasatiempo` | `sethobby` | Establecer tu pasatiempo. |

</details>

<details>
<summary><b>👥 Grupos</b> · 28 comandos</summary>

| Comando | Alias | Qué hace |
|---|---|---|
| `.autotraducir` | `autotrad`, `autotr` | Traduce automáticamente al idioma que elijas lo que llegue en otro. |
| `.bot` | — | Activar o desactivar el bot en el grupo. |
| `.clear` | — | Limpiar usuarios inactivos del grupo. |
| `.close` | `cerrar` | Cerrar el grupo para que solo admins puedan enviar mensajes. |
| `.count` | `mensajes`, `messages`, `msgcount` | Obtener el conteo de mensajes de un usuario. |
| `.del` | `delete`, `borrar`, `eliminar`, `odelete` | Eliminar para todos el mensaje al que respondes. |
| `.delwarn` | — | Eliminar una advertencia de un miembro del grupo. |
| `.demote` | `degradar` | Descender a un usuario de administrador. |
| `.gp` | `groupinfo` | Ver la información del grupo. |
| `.hidetag` | `tag` | Enviar un mensaje mencionando a todos los usuarios del grupo. |
| `.kick` | `ban`, `bang` | Expulsar a un usuario del grupo. |
| `.link` | — | Obtener el enlace del grupo. |
| `.open` | `abrir` | Abrir el grupo para que todos puedan enviar mensajes. |
| `.promote` | `promover` | Ascender a un usuario a administrador. |
| `.revoke` | `restablecer` | Restablecer el enlace del grupo. |
| `.setgoodbye` | — | Establecer un mensaje de despedida personalizado. |
| `.setgpbanner` | — | Cambiar la imagen del grupo. |
| `.setgpdesc` | — | Cambiar la descripción del grupo. |
| `.setgpname` | — | Cambiar el nombre del grupo. |
| `.setprimary` | — | Establecer un bot como primario del grupo. |
| `.setwarnlimit` | — | Establecer el límite de advertencias del grupo. |
| `.setwelcome` | — | Establecer un mensaje de bienvenida personalizado. |
| `.todos` | `tagall`, `mencionar` | Enviar un mensaje mencionando a todos los usuarios del grupo. |
| `.topcount` | `topmensajes`, `topmsgcount`, `topmessages` | Ver el top de usuarios con más mensajes en el grupo. |
| `.topinactive` | `topinactivos`, `topinactiveusers` | Ver el top de usuarios más inactivos del grupo. |
| `.warn` | — | Darle una advertencia a un miembro del grupo. |
| `.warns` | — | Ver todas las advertencias de un miembro del grupo. |
| `.welcome` | `bienvenida`, `goodbye`, `despedida`, `alerts`, `alertas`, `nsfw`, `antilink`, `antienlaces`, `antilinks`, `antistatus`, `antiestados`, `rpg`, `economy`, `economia`, `gacha`, `adminonly`, `onlyadmin` | Configurar opciones del grupo. |

</details>

<details>
<summary><b>👥 Grupos (extra)</b> · 3 comandos</summary>

| Comando | Alias | Qué hace |
|---|---|---|
| `.evento` | `event`, `agendar` | Crea una tarjeta de evento nativa en el grupo |
| `.fijar` | `fijarmsg`, `desfijar`, `unpin`, `pinmsg` | Fija (o desfija) el mensaje al que respondes, arriba del grupo |
| `.guardar` | `keep`, `salvar`, `soltar`, `unkeep` | Rescata un mensaje temporal para que no se borre (o lo suelta) |

</details>

<details>
<summary><b>📥 Descargas</b> · 16 comandos</summary>

| Comando | Alias | Qué hace |
|---|---|---|
| `.apk` | `aptoide`, `apkdl` | Buscar y descargar aplicaciones de Aptoide. |
| `.deezer` | `dzr`, `deezermusic` | Buscar música en Deezer (preview de 30 segundos). |
| `.drive` | `gdrive` | Descargar un archivo de Google Drive. |
| `.fb` | `facebook` | Descargar un video de Facebook. |
| `.imagen` | `img`, `image` | Buscar y descargar imágenes de Google. |
| `.instagram` | `ig`, `reel` | Descargar un reel de Instagram. |
| `.mediafire` | `mf` | Descargar un archivo de MediaFire. |
| `.pinterest` | `pin` | Buscar y descargar imágenes de Pinterest (⚠️ servicio temporalmente fuera de línea). |
| `.play` | `yt`, `musica`, `music`, `mp3`, `ytmp3`, `ytaudio`, `playaudio`, `playmp3` | Busca, reproduce y descarga música/videos con botones interactivos y precalentado 🎵 |
| `.play2` | `mp4`, `playvideo`, `ytvideo`, `ytmp4`, `video` | Busca y descarga videos de YouTube en formato MP4 📹 |
| `.playsoundcloud` | `playsc`, `scplay`, `soundcloud`, `scdl` | Busca y descarga canciones desde SoundCloud ☁️ |
| `.spotify` | `sp`, `spot`, `spotifydl`, `spotplay`, `spdl` | Busca y descarga canciones de Spotify en formato MP3 |
| `.tiktok` | `tt` | Descargar un video de TikTok. |
| `.twitter` | `x` | Descargar un video/imagen de Twitter/X. |
| `.ytdlp` | `ytdl` | Descarga video/canciones con yt-dlp local (turbo + auto-update). |
| `.ytsearch` | `search`, `yts` | Buscar vídeos de YouTube (carrusel de resultados). |

</details>

<details>
<summary><b>🎨 Stickers</b> · 19 comandos</summary>

| Comando | Alias | Qué hace |
|---|---|---|
| `.addsticker` | `stickeradd` | Agregar un sticker a un paquete. |
| `.attp` | `attp2`, `attp3` | Crear stickers de texto animados (attp, attp2, attp3). |
| `.brat` | — | Crear un sticker estilo brat con texto. |
| `.bratv` | — | Crear un video-sticker estilo brat. |
| `.delmeta` | `delstickermeta` | Restablecer el pack y autor por defecto para tus stickers. |
| `.delpack` | — | Eliminar un paquete de stickers. |
| `.emojimix` | — | Combinar dos emojis en un sticker. |
| `.getpack` | `pack`, `stickerpack` | Descargar un paquete de stickers. |
| `.newpack` | `newstickerpack` | Crear un nuevo paquete de stickers. |
| `.packlist` | `stickerpacks` | Listar tus paquetes de stickers. |
| `.qc` | — | Crear un sticker con texto estilo quote. |
| `.setpackprivate` | `setpackpriv`, `packprivate` | Establecer un paquete de stickers como privado. |
| `.setpackpublic` | `setpackpub`, `packpublic` | Establecer un paquete de stickers como público. |
| `.setstickermeta` | `setmeta` | Establecer el pack y autor por defecto para tus stickers. |
| `.setstickerpackdesc` | `setpackdesc`, `packdesc` | Establecer la descripción de un paquete de stickers. |
| `.setstickerpackname` | `setpackname`, `packname` | Cambiar el nombre de un paquete de stickers. |
| `.sticker` | `s` | Convertir una imagen o video a sticker. |
| `.stickerdel` | `delsticker` | Eliminar un sticker de un paquete. |
| `.stiksound` | `sks`, `stickerconsonido` | Crea stickers con sonido usando un sticker y un audio de MyInstants. |

</details>

<details>
<summary><b>🖼️ Media</b> · 1 comando</summary>

| Comando | Alias | Qué hace |
|---|---|---|
| `.audioeffect` | `bass`, `nightcore`, `slow`, `robot`, `reverse`, `blown` | Aplica efectos de sonido a notas de voz o archivos de audio |

</details>

<details>
<summary><b>🛠️ Utilidades</b> · 24 comandos</summary>

| Comando | Alias | Qué hace |
|---|---|---|
| `.acortar` | `shorturl`, `shorten`, `acorta` | Acortar un enlace con TinyURL. |
| `.ai` | `ia`, `chatgpt`, `gemini`, `chat` | Chatear con la IA con memoria conversacional y formato Meta AI. |
| `.btc` | `crypto`, `precio` | Precio de criptomonedas (BTC, ETH, SOL...). |
| `.carbon` | `codigoimg`, `codeimg` | Convertir código en una imagen bonita (carbon). |
| `.deepseek` | `ds`, `deepthink`, `reasoning`, `r1` | Razonamiento lógico avanzado y programación con DeepSeek-R1 🧠 |
| `.encuesta` | `poll`, `votacion`, `quiz` | Crea una encuesta, un quiz con respuesta correcta o una votación de varias opciones. |
| `.get` | `fetch` | Realizar solicitudes GET a páginas web (solo el dueño). |
| `.gitclone` | `git` | Buscar y descargar un repositorio de GitHub. |
| `.githubstalk` | `ghstalk`, `gh` | Ver información de un usuario de GitHub. |
| `.hd` | `enhance`, `remini` | Mejorar la calidad de una imagen. |
| `.letra` | `lyrics`, `lyric` | Buscar la letra de una canción. |
| `.morse` | `demorse` | Convertir texto a código morse (y viceversa). |
| `.pfp` | `getpic` | Ver la foto de perfil de un usuario. |
| `.ptv` | `videoredondo`, `redondo`, `notavideo` | Convierte el video que respondes en un video redondo |
| `.qrcode` | `qrgen`, `makeqr` | Generar un código QR a partir de un texto o enlace. |
| `.readviewonce` | `read`, `readvo` | Convertir imagen/video de una vista a contenido. |
| `.recordar` | `recordatorio`, `reminder`, `alarma` | Programar un recordatorio en X minutos. |
| `.say` | `decir` | Repetir un mensaje como el bot. |
| `.simi` | `llama`, `google`, `clima`, `wikipedia`, `wiki`, `horoscopo` | Consultas sin clave: IA, buscador, clima, Wikipedia y horóscopo. |
| `.toimg` | `toimage` | Convertir un sticker a imagen o GIF. |
| `.tourl` | — | Convertir una imagen/video/sticker respondido en un enlace. |
| `.translate` | `trad`, `traducir`, `tr` | Traduce un texto o el mensaje al que respondas. |
| `.tts` | `voz`, `decirvoz`, `speak` | Convierte texto a nota de voz con voz femenina en español. |
| `.wastalk` | `stalknum`, `numbstalk`, `perfilwa`, `infowa` | Ver información pública de un número de WhatsApp. |

</details>

<details>
<summary><b>🛠️ Utilidades (extra)</b> · 1 comando</summary>

| Comando | Alias | Qué hace |
|---|---|---|
| `.benchdl` | — | Prueba de velocidad de las APIs de descarga ⏱️ |

</details>

<details>
<summary><b>🌸 Anime</b> · 4 comandos</summary>

| Comando | Alias | Qué hace |
|---|---|---|
| `.angry` | `enojado`, `enojada`, `bleh`, `meh`, `bored`, `aburrido`, `aburrida`, `clap`, `aplaudir`, `coffee`, `cafe`, `dramatic`, `drama`, `drunk`, `ebria`, `ebrio`, `cold`, `impregnate`, `preg`, `preñar`, `embarazar`, `kisscheek`, `beso`, `besar`, `laugh`, `reír`, `love`, `amor`, `pout`, `mueca`, `punch`, `golpear`, `run`, `correr`, `sad`, `triste`, `scared`, `asustado`, `asustada`, `seduce`, `seducir`, `shy`, `timido`, `timida`, `sleep`, `dormir`, `smoke`, `fumar`, `spit`, `escupir`, `step`, `pisar`, `think`, `pensar`, `walk`, `caminar`, `hug`, `abrazar`, `kill`, `matar`, `eat`, `nom`, `comer`, `kiss`, `muak`, `wink`, `guiñar`, `pat`, `acariciar`, `happy`, `feliz`, `bully`, `molestar`, `bite`, `morder`, `blush`, `sonrojarse`, `wave`, `saludar`, `bath`, `bañarse`, `smug`, `presumir`, `smile`, `sonreir`, `highfive`, `chocar`, `handhold`, `tomar`, `cringe`, `avergonzarse`, `asco`, `bonk`, `golpe`, `cry`, `llorar`, `lick`, `lamer`, `slap`, `bofetada`, `dance`, `bailar`, `cuddle`, `acurrucar`, `sing`, `cantar`, `tickle`, `cosquillas`, `scream`, `gritar`, `push`, `empujar`, `nope`, `nop`, `jump`, `saltar`, `heat`, `calor`, `gaming`, `jugar`, `draw`, `dibujar`, `call`, `llamar`, `snuggle`, `acurrucarse`, `blowkiss`, `besito`, `trip`, `tropezar`, `stare`, `mirar`, `sniff`, `oler`, `curious`, `curioso`, `curiosa`, `thinkhard`, `comfort`, `consolar`, `peek`, `patear`, `patada`, `poke`, `toque`, `picar`, `feed`, `alimentar`, `baka`, `tonto`, `nod`, `asentir`, `shrug`, `encoger`, `thumbsup`, `pulgar`, `like`, `handshake`, `apreton`, `yawn`, `bostezar`, `bostezo`, `lurk`, `acechar`, `facepalm`, `palmada`, `tableflip`, `mesa`, `shoot`, `disparar`, `yeet`, `lanzar`, `peck`, `piquito` | Comandos de reacciones e interacciones de anime. |
| `.anime` | `anibusc` | Buscar información de un anime por AniList. |
| `.ppcp` | `ppcouple` | Generar imágenes para amistades o parejas. |
| `.waifu` | `neko` | Obtener una imagen de waifu aleatoria. |

</details>

<details>
<summary><b>🎮 Juegos</b> · 4 comandos</summary>

| Comando | Alias | Qué hace |
|---|---|---|
| `.adivina` | `guess`, `adivinar`, `numero` | Adivina el número del 1 al 100 🎯 |
| `.kuro` | `slash`, `kuroslash`, `reaccion` | Juego de reacción tipo KURO SLASH ⚔️ |
| `.trivia` | `preguntas`, `trivial` | Juego de preguntas y respuestas 🧠 |
| `.ttt` | `tresenraya`, `tateti` | Juega tres en raya con botones 🎮 |

</details>

<details>
<summary><b>🎲 Diversión</b> · 3 comandos</summary>

| Comando | Alias | Qué hace |
|---|---|---|
| `.chiste` | `dato`, `datointeresante`, `consejo`, `piropo`, `8ball`, `8bola`, `ship`, `pareja`, `dado`, `moneda`, `coin` | Comandos divertidos: chistes, datos, piropos, bola 8, ship, dado, moneda. |
| `.fax` | `facts`, `datos` | Dato curioso, frase y estado del bot con botones |
| `.rankbromistas` | `rankgay`, `ranklindo`, `rankcornudos`, `ranknazis`, `rankotaku`, `ranklesbianas`, `rankinfieles`, `rankfieles`, `ranktherian`, `gay`, `feo` | Rankings de broma y medidores para animar el grupo. |

</details>

<details>
<summary><b>🔞 NSFW (+18)</b> · 6 comandos</summary>

| Comando | Alias | Qué hace |
|---|---|---|
| `.anal` | `violar`, `cum`, `undress`, `encuerar`, `fuck`, `coger`, `spank`, `nalgada`, `lickpussy`, `fap`, `paja`, `grope`, `sixnine`, `69`, `suckboobs`, `grabboobs`, `blowjob`, `mamada`, `bj`, `boobjob`, `yuri`, `tijeras`, `footjob`, `cummouth`, `cumshot`, `handjob`, `lickass`, `lickdick`, `fingering`, `creampie`, `facesitting`, `deepthroat`, `thighjob`, `bondage`, `pegging`, `futanari`, `futa`, `yaoi`, `bukkake`, `orgy`, `orgia`, `squirt`, `squirting` | Comandos de reacciones NSFW entre usuarios. |
| `.danbooru` | `dbooru` | Buscar imágenes en Danbooru. |
| `.gelbooru` | `gbooru` | Buscar imágenes en Gelbooru. |
| `.r34` | `rule34`, `rule` | Buscar imágenes en Rule34. |
| `.xnxx` | — | Buscar y descargar videos de XNXX. |
| `.xvideos` | — | Buscar y descargar videos de XVideos. |

</details>
<!-- CATALOGO:FIN -->

## 🎛️ Botones y el aviso «Actualizar WhatsApp»

### Por qué sale ese aviso

No es un error del bot: es el **teléfono de quien recibe** diciendo que no sabe
dibujar ese tipo de mensaje. WhatsApp acepta el envío, así que a ti no te sale
ningún error y parece que «el mensaje no carga».

Tres cosas lo provocan:

1. **El nodo `bot`** (`biz_bot=1`): marca el mensaje como «de un bot de IA».
   Antes se metía en *todos* los chats privados.
2. **Tipos nuevos** que los clientes viejos no conocen: evento de calendario,
   álbum, tarjetas de IA…
3. **Botones del formato 2021** (`templateMessage` / `buttonsMessage`), retirados
   por WhatsApp.

### Cómo se arregló (de raíz, no comando por comando)

El arreglo no está en los comandos: está en **la única puerta por la que sale
todo mensaje** (`src/core/socket.js` → `src/lib/wa-guard.js`). Cada mensaje pasa
por el guardián, que:

- degrada a **texto plano** los tipos que rompen, **conservando el contenido**
  (un evento sale con fecha; una tarjeta, con su texto y sus botones escritos);
- **elimina el nodo `bot`** salvo que lo pidas explícitamente;
- **repara las tarjetas interactivas**: rellena `messageVersion` (sin él el
  teléfono las descarta), corrige cabeceras que declaran imagen y no la traen, y
  quita botones sin parámetros que invalidan toda la tarjeta;
- completa el nodo `quality_control` con `decision_id`, como el cliente oficial.

Se controla con `WA_SAFE_MODE` y `WA_ALLOW_TIPOS`. Además `.diag` te dice
**cuántos mensajes se degradaron y de qué tipo**.

<details>
<summary><b>Qué se manda hoy, mensaje por mensaje</b></summary>

| Mensaje | Estado | Nota |
|---|---|---|
| Tarjeta con botones (`quick_reply`, `cta_url`, `cta_copy`, `cta_call`) | ✅ | nativo, con respaldo a texto |
| Lista desplegable (`single_select` y lista clásica) | ✅ | |
| Carrusel de tarjetas | ✅ | |
| Tarjeta con imagen de cabecera | ✅ | |
| Encuestas (normal y tipo quiz) | ✅ | |
| Pin de mensaje | ✅ | |
| Álbum de fotos | ⚠️ | degradado a texto salvo `WA_ALLOW_TIPOS=albumMessage` |
| Evento de calendario | ⚠️ | ídem |
| Tarjeta enriquecida «IA» | ⚠️ | ídem |
| Añadir opción a encuesta viva | ❌ | el proto de `baileys@7.0.0-rc14` no lo trae |

Detalle técnico y comparativa con `@itsliaaa/baileys` y `whatsmeow`:
**[docs/BOTONES.md](docs/BOTONES.md)**.

</details>

## 🎨 Arte del bot

Todo el arte es propio y vive en el repositorio (nada de enlaces externos que se
rompan):

| Archivo | Dónde se ve |
|---|---|
| `assets/levi-mascota.png` | mascota del bot (avatar, menús) |
| `assets/levi-card.jpg` | tarjeta de presentación del README |
| `assets/rioku-chibi.png` | avatar de riokuroxi-svg (viene de Shin-MD) |
| `assets/rioku-chibi-card.jpg` | tarjeta de créditos del README |
| `docs/assets/visitas.svg` | contador del README (se redibuja solo) |
| `assets/imagenes/levi-banner.png` | banner del menú (día y noche) |
| `assets/imagenes/levi-menu-1..3.jpg` | rotación de imágenes de `.menu` / `.menucat` |
| `media/covers/levi-cover-1..3.jpg` | **portadas del `.play`** y del audio |
| `assets/imagenes/levi-avatar.jpg` | avatar por defecto del bot |

<div align="center">

<img src="assets/imagenes/levi-banner.png" alt="Banner del menú" height="200">
&nbsp;&nbsp;&nbsp;
<img src="media/covers/levi-cover-1.jpg" alt="Portada del play" height="200">
&nbsp;&nbsp;&nbsp;
<img src="media/covers/levi-cover-2.jpg" alt="Portada del play" height="200">

</div>

<details>
<summary><b>El contador (estilo Moe Counter)</b></summary>

Los contadores pixel-art de otros README se piden a `count.getloli.com`, que hoy
está detrás de Cloudflare: GitHub pide la imagen, recibe un **403** y la deja
rota. Sus espejos (`moe-counter.glitch.me`) redirigen al mismo sitio, así que
tampoco sirven.

Por eso este repositorio trae **su propio contador**, sin depender de nadie:

- `tools/contador.js` mide dos cosas reales con git —**commits** y **días en
  línea**— y dibuja el SVG con una tipografía de píxeles (números de 5×7 en
  tarjetas blancas inclinadas, con orejitas).
- `.github/workflows/contador.yml` lo ejecuta en cada push y una vez al día, y
  guarda el SVG si cambió.

Se puede tocar sin miedo: si el número se ve raro, `npm run contador` lo
redibuja en un segundo. Y si algún día quieres el contador de visitas de verdad,
este es el enlace, por si vuelve a estar arriba: `count.getloli.com/get/@levi-md`.

</details>

<details>
<summary><b>Cambiar el arte sin tocar código</b></summary>

- **Menú:** deja tus imágenes en `media/banners/` (se eligen por hora: `day` /
  `night`) o fuerza una con `MENU_IMAGE=/ruta/imagen.jpg` en `.env`.
- **Portadas del play:** reemplaza los archivos de `media/covers/` (se elige una
  al azar por canción) y la de respaldo `media/audio-cover.jpg`.
- **Imágenes del `.menucat`:** ponlas en `assets/imagenes/`.
- **Vídeo del menú:** sólo si defines `MENU_VIDEO_PATH` en `.env` (ya no se incluye un vídeo por defecto).

</details>

## 🛡️ Sesión, anti-ban y ritmo de envío

No hay ningún bot inmune a un baneo. Lo que sí hace Levi-MD es no comportarse
como un emisor descontrolado:

- **Cola serial con reintentos**: nada se manda en paralelo y un envío colgado no
  bloquea para siempre al resto.
- **Jitter gaussiano y ritmo configurable**: la espera cambia según el perfil del
  número, la hora y si el contacto es nuevo.
- **Warm-up y tope diario configurables**: `.warmup` enseña el día y el límite
  vigente; `WARMUP_START_MSGS`, `WARMUP_MAX_MSGS` y `WARMUP_DAYS` lo ajustan.
- **Modo seguro de mensajes** (`WA_SAFE_MODE=1`): degrada lo que un WhatsApp
  viejo no sabe dibujar, conservando el contenido.
- **La sesión no se borra por un corte de red**: sólo se limpia cuando WhatsApp
  dice que dejó de ser válida. `.resetsignal` renueva las llaves Signal de un
  grupo sin desvincular el bot.
- **Vigilancia**: si el proceso muere, el supervisor lo levanta con esperas
  crecientes; si se cae cinco veces en dos minutos, se detiene y deja el error
  en vez de entrar en un bucle.

Para ver el estado real en vez de fiarte de una cifra escrita: `.diag`, `.diag
motor`, `.health`, `.warmup` y `shin doctor`.

## 🗂️ Estructura

```
install.sh · shin.sh   instalación verificada y arranque de un comando
index.js · boot/       arranque, sesión, anti-crash
cmds/                  1 archivo = 1 comando (224)
src/core/              motor anti-ban, auth, watchdog, socket
src/commands/          router, contexto, loader
src/lib/                wa-guard, owner-check, stickers, descargas seguras…
src/services/           sesiones, economía, gacha, IA, watchdog
src/storage/            SQLite + respaldo JSON
src/network/            cola de envío, salud
scripts/ · tools/      consola, publicación, documentación y mantenimiento
assets/ · media/       arte del bot y portadas
docs/                  guías, mapa y página de comandos
test/                     82 archivos, 766 pruebas
```

## 🔧 Si algo no funciona

<details>
<summary><b>«Este comando es solo para el owner del bot»</b></summary>

Manda `.diag`. Te dice cómo te ve WhatsApp (`@s.whatsapp.net`, `@lid`, con sufijo
`:12`), qué número tiene guardado y por qué no coincide.

Causa típica: `OWNER_NUMBER` con `+`, espacios, o es el número del bot en vez del
tuyo. El número que manda es tu **número personal**, el que escribe al bot.

</details>

<details>
<summary><b>«Recibiste un mensaje que no es compatible con tu versión de WhatsApp»</b></summary>

Con `WA_SAFE_MODE=1` no debería pasar. Si pasa:

1. Revisa que no tengas `WA_BOT_NODE=1` ni `RICH_EXTRA=1`.
2. `.diag botones` → si la tarjeta de prueba llega, el motor está sano.
3. `.diag` → mira «mensajes degradados»: ahí sale el tipo culpable.
4. Si es un chat concreto, `.botones texto` baja ese chat a texto seguro.

</details>

<details>
<summary><b>El bot se desconecta o se reinicia solo</b></summary>

```bash
shin doctor
tail -f ~/Levi-MD/logs/*.log
```

No borres `data/` ni `Sessions/`: ahí viven la base y la vinculación. Si el
problema son las llaves de un grupo, `.resetsignal` las renueva sin pedir otro
código. Si el supervisor se rindió tras cinco caídas, lee el error antes de
volver a arrancar.

</details>

<details>
<summary><b>La instalación o una actualización falló</b></summary>

```bash
shin verify     # comprueba sin tocar nada
shin doctor     # reúne versiones, parches, sesión y espacio
shin repair     # reconstruye dependencias sin borrar tus datos
```

Para volver a una versión concreta:
`bash ~/Levi-MD/install.sh --update --version v3.9.5`.

</details>

<details>
<summary><b>Un comando no existe</b></summary>

El catálogo actual tiene 224 comandos. La rama `respaldo/levi-legacy` conserva
el bot anterior: puede servir para consultar algo que todavía no se migró, pero
no es la versión que se instala ni se mantiene.

</details>

## 🧪 Pruebas y documentación

```bash
npm test            # 766/766 pruebas en 82 archivos
npm run lint        # 0 errores
npm run typecheck
npm run docs:web    # regenera la página y el catálogo del README
npm run mapa        # regenera docs/MAPA.md
npm run firma:check # comprueba install.sh, shin.sh y SHA256SUMS
```

La suite se ejecuta archivo por archivo para evitar el fallo de tubería del
supervisor de Node. `test/resumen-suite.json` guarda la última corrida y es la
fuente de las cifras que anuncian el README y la página. CI repite las pruebas
en cada push.

## 📄 Licencia y atribución

**AGPL-3.0-only** · ver [LICENSE](LICENSE) y [NOTICE](NOTICE).

<br>

<div align="center">

<img src="assets/rioku-chibi-card.jpg" alt="riokuroxi-svg, autor de Shin-MD" width="250">

<br>

<sub><b>riokuroxi-svg</b> · el chibi es su avatar · autor de Shin-MD, el núcleo<br>
sobre el que corre este bot y el que puso el anti-ban</sub>

</div>

Este proyecto es una **obra derivada** de **Shin-MD** por **riokuroxi-svg**
([github.com/riokuroxi-svg/Shin-MD](https://github.com/riokuroxi-svg/Shin-MD)). El `NOTICE` se conserva sin
modificar y sus términos de la Sección 7 aplican: el crédito
«Basado en Shin-MD por riokuroxi-svg» aparece de forma permanente en `.menu` y
`.owner`, y las marcas `Shin-MD` y `反魂` quedan reservadas a su autor — este bot
no las usa como marca propia.

<div align="center">

<br>

<img src="docs/assets/visitas.svg" alt="Contador de Levi-MD: commits y días en línea" width="520">

<br><br>

---

<sub>Hecho para funcionar sin caerse · <b>Levi-MD</b><br>
base <a href="https://github.com/riokuroxi-svg/Shin-MD">Shin-MD</a> de riokuroxi-svg</sub>

</div>

---

Todo el mapa de la documentación: [docs/INDICE.md](docs/INDICE.md).
