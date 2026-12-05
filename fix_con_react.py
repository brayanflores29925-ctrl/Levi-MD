import pathlib
p = pathlib.Path("cmds/downloads/ytdlp.js")
t = p.read_text()
t = t.replace("// sin reaccion", "await msg.react('🕒')")
p.write_text(t)
print("OK CON REACT" if "msg.react('🕒')" in p.read_text() else "FALLO")
