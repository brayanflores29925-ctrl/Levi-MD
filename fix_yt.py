import pathlib
p = pathlib.Path("cmds/downloads/ytsearch.js")
t = p.read_text()
old = """    const tarjetas = videos.map((v, i) => buildTarjeta({"""
new = """    const botNum = String(sock.user?.id || "").split(":")[0].split("@")[0]
    const tarjetas = videos.map((v, i) => buildTarjeta({"""
t = t.replace(old, new)

old2 = """      botones: [
        { texto: '⬇️ Descargar', id: `${usedPrefix}ytdlp ${v.url} audio` },"""
new2 = """      botones: [
        { texto: '⬇️ Descargar', url: `https://wa.me/${botNum}?text=${encodeURIComponent(`${usedPrefix}ytdlp ${v.url} audio`)}` },"""
t = t.replace(old2, new2)
p.write_text(t)
print("OK" if "wa.me" in p.read_text() else "FALLO")
