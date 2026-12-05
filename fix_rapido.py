import pathlib
p = pathlib.Path("cmds/downloads/ytdlp.js")
t = p.read_text()
t = t.replace("height<=720", "height<=480")
t = t.replace("VIDEO 720p", "VIDEO 480p")
t = t.replace("video (≤720p)", "video (≤480p)")
p.write_text(t)
print("OK RAPIDO" if "height<=480" in p.read_text() else "FALLO")
