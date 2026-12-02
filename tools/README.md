# `tools/` — utilidades de desarrollo

Todo lo que hay aquí se ejecuta a mano o desde un script de `package.json`; el
bot no lo importa al arrancar.

| Archivo | Qué hace | Cómo se usa |
|---|---|---|
| `levi-card.py` | Genera `assets/levi-card.jpg`, la tarjeta de presentación del README | `python3 tools/levi-card.py` |
| `rioku-card.py` | Genera `assets/rioku-chibi-card.jpg`, la tarjeta de créditos | `python3 tools/rioku-card.py` |
| `contador.js` | Redibuja `docs/assets/visitas.svg` con commits y días reales | `npm run contador` |
| `mapa.mjs` | Genera `docs/MAPA.md` desde el repositorio | `npm run mapa` |
| `preview-consola.mjs` | Vista previa de la consola, sin conectar WhatsApp | `node tools/preview-consola.mjs` |

Las dos tarjetas necesitan Python con `numpy` y `pillow`, y leen el arte
original de `assets/`:

```bash
python3 -m pip install numpy pillow
python3 tools/levi-card.py
python3 tools/rioku-card.py
```

`levi-card.py` usa `assets/levi-mascota.png`; `rioku-card.py` usa
`assets/rioku-chibi.png`. Los dos PNG son arte original y deben conservarse
mientras se quieran regenerar las tarjetas.

## Qué se retiró

Hasta 3.9.5 había una segunda cadena (`build_pastel.py`, `build_perfil.py`,
`preparar_arte.py`, `build_preview.py`, `svgkit.py`, `pastel_lienzo.py` y
`fuentes/`) que generaba decenas de SVG en `docs/assets/pastel/`,
`docs/assets/perfil/` y `docs/assets/arte/`. Ninguno de esos archivos se
publicaba en el README ni en la web: sólo engordaban el repositorio y hacían
que cada release reescribiera arte muerto. Se eliminaron junto con sus
salidas. Si algún día hace falta recuperarlos, están en el historial de git.
