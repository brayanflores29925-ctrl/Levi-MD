# LEEME — guía para arrancar Levi-MD sin saber programar

Esta guía no supone que sepas JavaScript. Si algo sale mal, en el paso 6 está
lo que hay que mandar para que te ayuden.

---

## 1. Lo que necesitas

- Un **número secundario** de WhatsApp para el bot. El número que usas a diario
  NO sirve para vincularlo: al conectar, ese número queda controlado por el bot.
- Tu **número personal**, que será el del dueño (`OWNER_NUMBER`).
- Un teléfono con **Termux** (Android) o una computadora/servidor. El instalador
  comprueba Node **22.5 o superior** y, si falta, lo instala.

En Android, descarga Termux desde
[F-Droid](https://f-droid.org/packages/com.termux/), no desde Play Store.

---

## 2. Instalar el bot

Pega esta sola línea y espera:

```bash
curl -fsSL https://raw.githubusercontent.com/brayanflores29925-ctrl/Levi-MD/v3.9.5/shin.sh | sh
```

Hace todo el camino: detecta el aparato, instala Node/git si hacen falta,
comprueba la huella SHA-256 de la versión, descarga Levi-MD en `~/Levi-MD`,
instala dependencias, verifica los parches y deja el comando `shin` en el PATH.
Si algo se corta, vuelve a pegar la misma línea: continúa sin borrar tus datos.

Al terminar verás un resumen con **`Levi-MD 3.9.5 instalado`**, la carpeta y el
comando para arrancar.

Si prefieres descargar y revisar los archivos antes de ejecutarlos, usa el
**modo auditor** del [README](README.md#-modo-auditor-bajar-los-archivos-antes-de-ejecutar).
Ahí se descargan `install.sh`, `shin.sh` y `SHA256SUMS` juntos; sin `shin.sh` la
comprobación de huellas no puede completarse.

### Para actualizar más adelante

```bash
shin update
```

No toca tu `.env`, `Sessions/` ni `data/`, y antes de moverse guarda un respaldo
consistente de la base. Otros comandos útiles:

| Quiero… | Comando |
|---|---|
| arrancar | `shin` |
| arrancar pidiendo código | `shin --code` |
| reparar | `shin repair` |
| comprobar | `shin verify` |
| diagnóstico completo | `shin doctor` |

---

## 3. Crear tu configuración

El instalador ya crea `~/Levi-MD/.env` a partir de `.env.example` si no existe.
Ábrelo con cualquier editor (`nano ~/Levi-MD/.env`) y cambia **solo esto**:

```env
# TU número personal (no el del bot), solo dígitos, sin + ni espacios
OWNER_NUMBER=50494874330

# Tu nombre, para el comando .owner
OWNER_NAME=Brayan
```

Reglas del número:

- Solo dígitos. `+504 9487 4330` se escribe `50494874330`.
- Honduras (504) usa el número tal cual, sin prefijos extra.
- Si algún día el bot te dice que no eres el dueño, manda `.diag` (paso 6).

El resto déjalo como está. En particular:

```env
WA_BOT_NODE=0     # NO lo cambies a 1
RICH_EXTRA=0      # NO lo cambies a 1
```

Esos dos son los que hacen que WhatsApp muestre *«Recibiste un mensaje que no es
compatible con tu versión de WhatsApp»* o que te limiten la cuenta.

---

## 4. Arrancar y vincular

Desde cualquier carpeta:

```bash
shin --code
```

La primera vez pregunta el **número del bot** (el secundario). Después aparece
un **código de 8 caracteres** en el panel. En el teléfono del bot:

**WhatsApp → Ajustes → Dispositivos vinculados → Vincular un dispositivo →
Vincular con número de teléfono** → escribes el código.

Cuando termine dice algo como `✓ conectado`. Ya puedes escribirle `.menu` desde
tu número personal.

En un servidor, para dejarlo como servicio:

```bash
shin service
```

Con pm2 también puedes usar `pm2 start npm --name levi-md -- start` desde
`~/Levi-MD`. `pm2 logs levi-md` muestra lo que pasa.

---

## 5. Cambiar la foto, el nombre y el canal

Todo esto se hace **escribiéndole al bot desde TU número** (el de
`OWNER_NUMBER`), en chat privado:

| Quiero… | Mando… |
|---|---|
| cambiar la foto | `.setpfp` **respondiendo** a la imagen que quiero poner |
| cambiar el nombre | `.setname Levi/Levi-MD` (corto/largo) |
| cambiar el estado | `.setstatus mi texto` |
| cambiar el canal | `.setchannel https://whatsapp.com/channel/XXXXXXXX` |
| cambiar el prefijo | `.setprefix .` |
| reiniciar el bot | `.restart` |

Si alguno contesta **«Este comando es solo para el owner del bot»**, es que el
bot no te está reconociendo: ve al paso 6.

---

## 6. Cuando algo se ve raro

### «No me reconoce / no soy el owner»

Mándale al bot:

```
.diag
```

Te contesta con algo así:

```
▸ Remitente: 50494874330:12@s.whatsapp.net
▸ Owner guardado: 504••••••30
▸ Yo soy el dueño: SÍ — número coincide
```

- Si dice **NO** y el motivo es `@lid`, el `.env` tiene mal el `OWNER_NUMBER`
  (revisa que sea el número **personal**, solo dígitos).
- Si dice `OWNER_NUMBER vacío en el .env`, no creaste el `.env` o el archivo se
  llama distinto (`env` sin el punto, por ejemplo).

### «Recibiste un mensaje que no es compatible con tu versión de WhatsApp»

Ese cartel aparece cuando el bot manda un tipo de mensaje que el WhatsApp de
quien lo recibe no sabe dibujar. Casi siempre es una de estas dos cosas:

1. `WA_BOT_NODE=1` en el `.env` → ponlo en `0` y reinicia con `.restart`.
2. Un mensaje de "botones viejos" (`templateMessage`/`buttonsMessage`), que
   WhatsApp ya no acepta. Manda `.diag botones`: si la tarjeta de prueba llega
   bien, el bot está sano y el problema es de un comando concreto (dime cuál).

### El bot se desconecta solo

```bash
shin doctor
tail -f ~/Levi-MD/logs/*.log
```

Copia las últimas líneas del registro. No borres `Sessions/` (la vinculación)
ni `data/` (la base y los datos). Si sólo fallan las llaves de un grupo,
`.resetsignal` las renueva sin volver a vincular.

---

## 7. Reglas para no perder el número

- Un bot **nunca** es inmune a un ban. Usa un número que no te importe perder.
- No lo pongas a mandar publicidad ni a escribirle a gente que no te conoce.
- Reenvía poco, y no uses el mismo texto idéntico cientos de veces.
- `RICH_EXTRA=0` y `WA_BOT_NODE=0` siempre.

---

## 8. Si rompes algo

Todo lo que había antes de la limpieza quedó guardado en la rama
`respaldo/levi-legacy` del repositorio. Para volver a verlo:

```bash
git fetch --all
git checkout respaldo/levi-legacy
```

Y para volver al bot nuevo: `git checkout main`.

---

Base: **Shin-MD** por riokuroxi-svg — <https://github.com/riokuroxi-svg/Shin-MD>
(AGPL-3.0 · el crédito va en `.menu` y `.owner`, no se quita).
