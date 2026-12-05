import pathlib
# 1) Parchear el -f best de la linea 157
p = pathlib.Path("cmds/downloads/ytdlp.js")
t = p.read_text()
t = t.replace("['-f', 'best',", "['-f', 'bv[height<=480]+ba/b',")
# 2) Asegurar que use node como JS runtime en todos los modos
t = t.replace("bestvideo[height<=480][ext=mp4]+bestaudio[ext=m4a]/best[ext=mp4]/best", "bv[height<=480]+ba/b")
t = t.replace("bestaudio/best", "ba/b")
p.write_text(t)

# 3) Agregar --js-runtimes node al turbo para que YouTube no pida deno
p2 = pathlib.Path("src/lib/ytdlp-turbo.js")
t2 = p2.read_text()
if "--js-runtimes" not in t2:
    t2 = t2.replace("['-N', '8', '--no-playlist'", "['-N', '8', '--no-playlist', '--js-runtimes', 'node'")
    p2.write_text(t2)

print("OK FINAL")
print("ytdlp.js tiene best solo?", "'-f', 'best'" in p.read_text())
print("turbo tiene js-runtimes?", "--js-runtimes" in p2.read_text())
