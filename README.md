<div align="center">

<img src="docs/assets/levi-anim.svg" alt="Levi-MD — bot de WhatsApp" width="100%">

<img src="assets/imagenes/levi-menu-1.jpg" alt="Levi, la mascota del bot" width="340">

# Levi-MD

**Tu bot de WhatsApp con el nombre, las imágenes y los comandos de Levi.**

[Instalación](#instalación) · [Menú](#menú-y-comandos) · [Documentación](docs/INDICE.md) · [Termux](docs/TERMUX.md) · [Licencia](#licencia)

</div>

Levi-MD es un bot de WhatsApp multidispositivo basado en Shin-MD. Conserva la identidad de Levi y utiliza el menú interactivo, la cola de envío y los arreglos de comandos de la base actual. Incluye comandos de anime, descargas, administración, juegos, economía y gacha.

## Requisitos

- Node.js 22.5 o posterior, npm 10 o posterior y Git.
- En Android, Termux de [F-Droid](https://f-droid.org/packages/com.termux/) o de su [repositorio oficial](https://github.com/termux/termux-app). No uses la versión antigua de Google Play.
- Acceso a internet y una cuenta de WhatsApp para vincular el dispositivo. Las funciones multimedia pueden necesitar herramientas adicionales como ffmpeg.

## Instalación

**Repositorio privado:** para clonar o descargar sus archivos necesitas una cuenta autorizada y autenticación en GitHub. Los enlaces de instalación directa no funcionan de forma anónima; no incluyas tokens en comandos compartidos ni en archivos del proyecto.

Para instalar la **rama main** actual en Termux o Linux:

```sh
curl -fsSL https://raw.githubusercontent.com/brayanflores29925-ctrl/Levi-MD/main/shin.sh | SHIN_VERSION=main sh
```

El instalador verifica la huella SHA-256 antes de ejecutar `install.sh`, prepara la instalación y solicita la vinculación. Revisa los scripts antes de ejecutarlos si necesitas auditarlos. La huella descargada del mismo repositorio detecta errores de transferencia, pero no sustituye una firma independiente.

Para descargar sin iniciar el bot inmediatamente:

```sh
curl -fsSL https://raw.githubusercontent.com/brayanflores29925-ctrl/Levi-MD/main/shin.sh | SHIN_VERSION=main sh -s -- --no-arrancar
```

Para instalación manual:

```sh
git clone https://github.com/brayanflores29925-ctrl/Levi-MD.git
cd Levi-MD
npm ci
npm start
```

Consulta la [guía de Termux](docs/TERMUX.md) para detalles, laboratorio y limitaciones. No compartas tus credenciales ni los archivos de sesión.

## Menú y comandos

Envía `.menu` en WhatsApp para abrir el menú interactivo. Las portadas y categorías utilizan las imágenes de Levi en `assets/imagenes/`; el nombre visible es **Levi-MD**. El menú incluye atribución a Shin-MD y se adapta al cliente de WhatsApp; si los botones no están disponibles, usa el respaldo en texto.

Entre los comandos se encuentran `.pat`, `.play`, `.play2`, `.apk`, `.warmup` y `.rw`. La disponibilidad de descargas y animaciones depende de servicios externos. El dueño puede cambiar la configuración según las opciones de `.env.example`.

## Pruebas

```sh
npm test
npm run typecheck
npm run test:termux
```

El laboratorio de Termux usa un directorio temporal y simula las variables del entorno en Linux; **no es un dispositivo Android real**. No vincula WhatsApp ni cambia los paquetes del sistema.

## Licencia

[AGPL-3.0-only](LICENSE). Consulta [NOTICE](NOTICE) para la atribución y los términos aplicables.

Basado en Shin-MD por riokuroxi-svg — https://github.com/riokuroxi-svg/Shin-MD
