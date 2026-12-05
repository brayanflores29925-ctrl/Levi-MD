import pathlib
p = pathlib.Path("cmds/downloads/ytsearch.js")
t = p.read_text()
t = t.replace('    const botNum = String(sock.user?.id || "").split(":")[0].split("@")[0]\n', '')
old = """        { texto: '⬇️ Descargar', url: `https://wa.me/${botNum}?text=${encodeURIComponent(`${usedPrefix}ytdlp ${v.url} audio`)}` },"""
new = """        { texto: '⬇️ Descargar', id: `${usedPrefix}ytdlp ${v.url} audio` },"""
t = t.replace(old, new)
p.write_text(t)
print("OK" if "id: `${usedPrefix}ytdlp" in p.read_text() else "FALLO")
