# Levi-MD en Termux

Instala Termux desde F-Droid o el repositorio oficial, abre la aplicación y ejecuta:

```sh
curl -fsSL https://raw.githubusercontent.com/brayanflores29925-ctrl/Levi-MD/main/shin.sh | SHIN_VERSION=main sh
```

El comando sigue la rama `main`; puede cambiar con el tiempo. Para inspeccionar los scripts antes de ejecutarlos, descarga `shin.sh`, `install.sh` y `SHA256SUMS` desde el repositorio y léelos. Un resumen publicado junto con los archivos detecta corrupción accidental, pero no autentica al autor por sí solo.

Sigue las instrucciones para instalar las dependencias y vincular WhatsApp. Mantén privados `.env`, las bases de datos y los archivos de sesión. No elimines la sesión si deseas conservar el vínculo.

## Arranque recomendado en Modo Lite

En teléfonos con poca memoria RAM se recomienda iniciar la **Edición Lite** (conserva todos los comandos con menor consumo de memoria y sin abrir el panel web ni enviar video en el menú):

```sh
cp -n .env.example .env
# Configura OWNER_NUMBER en .env (solo dígitos con código de país)
npm run start:lite
```

Consulta [docs/LITE.md](LITE.md) para ver todas las variables disponibles (`LITE_MODE`, `WEB_PANEL`, `MENU_VIDEO`, `MENU_AUDIO`, `WELCOME_CARD`, `SKIP_GROUP_FETCH`).

## Laboratorio reproducible

Desde una copia Git limpia con Node 22.5+, npm 10+ y Git:

```sh
npm ci
npm run test:termux
```

El laboratorio utiliza una carpeta temporal, configura las variables típicas de Termux, impide que `pkg` modifique el equipo, instala la copia Git local mediante el arranque verifica la carga de comandos clave y arranca el proceso brevemente en modo QR sin vincular una cuenta. Elimina su carpeta temporal al terminar. Requiere acceso a la red para descargar dependencias de npm. Prueba el código que está en el commit actual, no cambios sin confirmar.

Es una simulación de Termux sobre Linux: **no reproduce Android, Bionic, ARM ni la vinculación real de WhatsApp**. Para comprobar compatibilidad completa, repite la instalación en un teléfono o emulador Android con Termux y vincula una cuenta de prueba.

## Problemas frecuentes

- **La descarga falla:** verifica la conexión y vuelve a intentarlo; el instalador informa si no coincide la huella.
- **No se abre la vinculación:** comprueba que tu dispositivo tenga acceso a internet y sigue las instrucciones de la consola.
- **Una descarga multimedia falla:** puede depender de servicios externos o de utilidades multimedia instaladas en el dispositivo.
- **Botones distintos o ausentes:** actualiza WhatsApp; el menú incluye un respaldo en texto.
