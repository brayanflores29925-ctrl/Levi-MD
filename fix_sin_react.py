import pathlib
p = pathlib.Path("cmds/downloads/ytdlp.js")
t = p.read_text()
# Quitar la reaccion del reloj
t = t.replace("await msg.react('🕒')", "// sin reaccion")
t = t.replace('await msg.react("🕒")', "// sin reaccion")
t = t.replace("await msg.react('🕐')", "// sin reaccion")
p.write_text(t)
print("OK SIN REACT" if "msg.react('🕒')" not in p.read_text() and 'msg.react("🕒")' not in p.read_text() else "TODAVIA TIENE REACT")
