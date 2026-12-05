import pathlib
p = pathlib.Path("cmds/downloads/ytsearch.js")
t = p.read_text()
old = """      botones: [
        { texto: '⬇️ Descargar', id: `${usedPrefix}ytdlp ${v.url} audio` },
        { texto: '▶️ Ver en YouTube', url: v.url },
        { texto: '📋 Copiar enlace', copiar: v.url },
      ],"""
new = """      botones: [
        { texto: '🎬 Video', id: `${usedPrefix}ytdlp ${v.url} video` },
        { texto: '🎵 Audio', id: `${usedPrefix}ytdlp ${v.url} audio` },
        { texto: '▶️ Ver en YouTube', url: v.url },
      ],"""
assert old in t, "no encontre botones"
t = t.replace(old, new)
p.write_text(t)
print("OK BOTONES")
