const fs = require('fs');
// Detecta si el archivo es index.js o main.js
let p = fs.existsSync('index.js') ? 'index.js' : 'main.js';
let s = fs.readFileSync(p, 'utf8');

// Función segura para borrar comandos sin romper el código
function removeCommand(src, cmdName) {
    let start = src.indexOf(`case '${cmdName}':`);
    if (start === -1) return src;
    let nextCase = src.indexOf("case '", start + 10);
    if (nextCase === -1) nextCase = src.indexOf('default:', start + 10);
    if (nextCase === -1) nextCase = src.length;
    return src.slice(0, start) + src.slice(nextCase);
}

// Borramos los comandos viejos para que no se dupliquen
['simi', 'chatgpt', 'gpt', 'llama', 'google', 'wikipedia', 'clima', 'sticker', 's', 'attp', 'attp2', 'attp3', 'horoscopo', 'toimg', 'hd'].forEach(c => {
    s = removeCommand(s, c);
});

const js_code = `
    // ==========================================
    // HERRAMIENTAS (SISTEMA SHISUI-BOT ADAPTADO)
    // ==========================================
    case 'simi': {
      const prompt = cuerpo.slice(cmd.length).trim();
      if (!prompt) { await sock.sendMessage(jid, { text: 'Uso: #simi <mensaje>' }, { quoted: m }); break; }
      try {
        const res = await fetch('https://text.pollinations.ai/' + encodeURIComponent('Responde como SimSimi, un loro gracioso y sarcástico. Sé breve. El usuario dice: ' + prompt) + '?model=openai');
        const text = await res.text();
        await sock.sendMessage(jid, { text: '🤖 ' + text.trim() }, { quoted: m });
      } catch (e) { await sock.sendMessage(jid, { text: '❌ Simi no quiere hablar ahora.' }, { quoted: m }); }
      break;
    }
    case 'chatgpt': case 'gpt': {
      const prompt = cuerpo.slice(cmd.length).trim();
      if (!prompt) { await sock.sendMessage(jid, { text: 'Uso: #' + cmd + ' <pregunta>' }, { quoted: m }); break; }
      try {
        const res = await fetch('https://text.pollinations.ai/' + encodeURIComponent(prompt) + '?model=openai');
        const text = await res.text();
        await sock.sendMessage(jid, { text: '🤖 ' + text.trim() }, { quoted: m });
      } catch (e) { await sock.sendMessage(jid, { text: '❌ Error consultando a ChatGPT.' }, { quoted: m }); }
      break;
    }
    case 'llama': {
      const prompt = cuerpo.slice(cmd.length).trim();
      if (!prompt) { await sock.sendMessage(jid, { text: 'Uso: #llama <pregunta>' }, { quoted: m }); break; }
      try {
        const res = await fetch('https://text.pollinations.ai/' + encodeURIComponent(prompt) + '?model=openai');
        const text = await res.text();
        await sock.sendMessage(jid, { text: '🦙 ' + text.trim() }, { quoted: m });
      } catch (e) { await sock.sendMessage(jid, { text: '❌ Error consultando a Llama.' }, { quoted: m }); }
      break;
    }
    case 'google': {
      const query = cuerpo.slice(cmd.length).trim();
      if (!query) { await sock.sendMessage(jid, { text: 'Uso: #google <búsqueda>' }, { quoted: m }); break; }
      try {
        const res = await fetch('https://html.duckduckgo.com/html/?q=' + encodeURIComponent(query), { headers: { 'User-Agent': 'Mozilla/5.0' } });
        const html = await res.text();
        const match = html.match(/<a rel="nofollow" class="result__a" href="([^"]+)">(.*?)<\/a>/s);
        if (match) {
          let url = match[1];
          if (url.startsWith('//duckduckgo.com/l/?uddg=')) url = decodeURIComponent(url.split('uddg=')[1].split('&')[0]);
          const title = match[2].replace(/<[^>]*>?/gm, '');
          await sock.sendMessage(jid, { text: '🔍 *' + title + '*\\n🔗 ' + url }, { quoted: m });
        } else {
          const link = 'https://www.google.com/search?q=' + encodeURIComponent(query);
          await sock.sendMessage(jid, { text: '🔎 No pude extraer resultados. Busca aquí:\\n' + link }, { quoted: m });
        }
      } catch (e) { await sock.sendMessage(jid, { text: '❌ Error buscando en Google.' }, { quoted: m }); }
      break;
    }
    case 'wikipedia': {
      const query = cuerpo.slice(cmd.length).trim();
      if (!query) { await sock.sendMessage(jid, { text: 'Uso: #wikipedia <tema>' }, { quoted: m }); break; }
      try {
        const res = await fetch('https://es.wikipedia.org/w/api.php?action=query&list=search&srsearch=' + encodeURIComponent(query) + '&format=json&origin=*');
        const data = await res.json();
        if (data.query && data.query.search.length > 0) {
          const art = data.query.search[0];
          await sock.sendMessage(jid, { text: '📚 *' + art.title + '*\\n🔗 https://es.wikipedia.org/wiki/' + encodeURIComponent(art.title.replace(/ /g, '_')) }, { quoted: m });
        } else { await sock.sendMessage(jid, { text: '❌ No encontré nada.' }, { quoted: m }); }
      } catch (e) { await sock.sendMessage(jid, { text: '❌ Error en Wikipedia.' }, { quoted: m }); }
      break;
    }
    case 'clima': {
      const ciudad = cuerpo.slice(cmd.length).trim();
      if (!ciudad) { await sock.sendMessage(jid, { text: 'Uso: #clima <ciudad>' }, { quoted: m }); break; }
      try {
        const res = await fetch('https://wttr.in/' + encodeURIComponent(ciudad) + '?format=j1');
        const data = await res.json();
        const curr = data.current_condition[0];
        await sock.sendMessage(jid, { text: '🌤️ *Clima en ' + ciudad + '*\\n🌡️ Temp: ' + curr.temp_C + '°C\\n💨 Viento: ' + curr.windspeedKmph + ' km/h\\n💧 Humedad: ' + curr.humidity + '%' }, { quoted: m });
      } catch (e) { await sock.sendMessage(jid, { text: '❌ No encontré esa ciudad.' }, { quoted: m }); }
      break;
    }
    case 'sticker': case 's': {
      const quoted = m.message?.extendedTextMessage?.contextInfo?.quotedMessage;
      if (!quoted || (!quoted.imageMessage && !quoted.videoMessage)) { await sock.sendMessage(jid, { text: '❌ Responde a una imagen o video.' }, { quoted: m }); break; }
      try {
        const { downloadMediaMessage } = require('@whiskeysockets/baileys');
        const buffer = await downloadMediaMessage({ message: quoted, key: { remoteJid: jid, id: m.message.extendedTextMessage.contextInfo.stanzaId, participant: m.message.extendedTextMessage.contextInfo.participant } }, 'buffer', {}, { logger: console });
        const { exec } = require('child_process');
        const { promisify } = require('util');
        const execAsync = promisify(exec);
        const fs = require('fs');
        const inPath = '/tmp/in_' + Date.now() + (quoted.videoMessage ? '.mp4' : '.jpg');
        const outPath = '/tmp/out_' + Date.now() + '.webp';
        fs.writeFileSync(inPath, buffer);
        await execAsync('ffmpeg -y -i "' + inPath + '" -vf "scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=black@0" -c:v libwebp -lossless 1 -q:v 70 -loop 0 -preset default -an -vsync 0 "' + outPath + '"');
        const sticker = fs.readFileSync(outPath);
        await sock.sendMessage(jid, { sticker: sticker }, { quoted: m });
        fs.unlinkSync(inPath); fs.unlinkSync(outPath);
      } catch (e) { await sock.sendMessage(jid, { text: '❌ Error al crear sticker.' }, { quoted: m }); }
      break;
    }
    case 'attp': case 'attp2': case 'attp3': {
      const text = cuerpo.slice(cmd.length).trim();
      if (!text) { await sock.sendMessage(jid, { text: 'Uso: #' + cmd + ' <texto>' }, { quoted: m }); break; }
      try {
        const { exec } = require('child_process');
        const { promisify } = require('util');
        const execAsync = promisify(exec);
        const fs = require('fs');
        const fontPath = '/tmp/font.ttf';
        if (!fs.existsSync(fontPath)) {
          const fontRes = await fetch('https://github.com/google/fonts/raw/main/apache/roboto/Roboto-Bold.ttf');
          fs.writeFileSync(fontPath, Buffer.from(await fontRes.arrayBuffer()));
        }
        const outPath = '/tmp/attp_' + Date.now() + '.webp';
        const cleanText = text.replace(/['"\\\\]/g, '');
        await execAsync('ffmpeg -y -f lavfi -i color=c=black:s=512x512:d=1 -vf "drawtext=fontfile=' + fontPath + ':text=\\'' + cleanText + '\\':fontcolor=white:fontsize=64:x=(w-text_w)/2:y=(h-text_h)/2" -vcodec libwebp -lossless 1 -q:v 60 -loop 0 -preset default -an -vsync 0 "' + outPath + '"');
        const buffer = fs.readFileSync(outPath);
        await sock.sendMessage(jid, { sticker: buffer }, { quoted: m });
        fs.unlinkSync(outPath);
      } catch (e) { await sock.sendMessage(jid, { text: '❌ Error al crear sticker de texto.' }, { quoted: m }); }
      break;
    }
    case 'horoscopo': {
      const signo = cuerpo.slice(cmd.length).trim().toLowerCase();
      if (!signo) { await sock.sendMessage(jid, { text: 'Uso: #horoscopo <signo>' }, { quoted: m }); break; }
      const frases = ['Hoy es un buen día para tomar decisiones.', 'La energía fluye a tu favor.', 'Podrías recibir una noticia inesperada.', 'Es momento de cuidar tu salud.', 'Una conversación pendiente te dará claridad.'];
      await sock.sendMessage(jid, { text: '🔮 *Horóscopo para ' + signo.toUpperCase() + '*\\n\\n' + frases[Math.floor(Math.random() * frases.length)] }, { quoted: m });
      break;
    }
    case 'toimg': {
      const quoted = m.message?.extendedTextMessage?.contextInfo?.quotedMessage;
      if (!quoted || !quoted.stickerMessage) { await sock.sendMessage(jid, { text: '❌ Responde a un sticker.' }, { quoted: m }); break; }
      try {
        const { downloadMediaMessage } = require('@whiskeysockets/baileys');
        const buffer = await downloadMediaMessage({ message: quoted, key: { remoteJid: jid, id: m.message.extendedTextMessage.contextInfo.stanzaId, participant: m.message.extendedTextMessage.contextInfo.participant } }, 'buffer', {}, { logger: console });
        const Jimp = require('jimp');
        const image = await Jimp.read(buffer);
        const pngBuffer = await image.getBufferAsync(Jimp.MIME_PNG);
        await sock.sendMessage(jid, { image: pngBuffer, caption: '✅ Sticker convertido a PNG' }, { quoted: m });
      } catch (e) { await sock.sendMessage(jid, { text: '❌ Error al convertir.' }, { quoted: m }); }
      break;
    }
    case 'hd': {
      const quoted = m.message?.extendedTextMessage?.contextInfo?.quotedMessage;
      if (!quoted || !quoted.imageMessage) { await sock.sendMessage(jid, { text: '❌ Responde a una imagen.' }, { quoted: m }); break; }
      try {
        const { downloadMediaMessage } = require('@whiskeysockets/baileys');
        const buffer = await downloadMediaMessage({ message: quoted, key: { remoteJid: jid, id: m.message.extendedTextMessage.contextInfo.stanzaId, participant: m.message.extendedTextMessage.contextInfo.participant } }, 'buffer', {}, { logger: console });
        const Jimp = require('jimp');
        const image = await Jimp.read(buffer);
        image.scale(2).contrast(0.15).brightness(0.05);
        const finalBuffer = await image.getBufferAsync(Jimp.MIME_JPEG);
        await sock.sendMessage(jid, { image: finalBuffer, caption: '✅ Imagen mejorada (HD)' }, { quoted: m });
      } catch (e) { await sock.sendMessage(jid, { text: '❌ Error al mejorar la imagen.' }, { quoted: m }); }
      break;
    }
`;

// Inyectamos el código justo al inicio del switch
const switch_idx = s.indexOf("switch (comando)") !== -1 ? s.indexOf("switch (comando)") : s.indexOf("switch(cmd)");
if (switch_idx !== -1) {
    const insert_pos = s.indexOf("{", switch_idx) + 1;
    s = s.slice(0, insert_pos) + "\n" + js_code + "\n" + s.slice(insert_pos);
    fs.writeFileSync(p, s);
    console.log('✅ ¡Herramientas inyectadas de forma segura en ' + p + '!');
} else {
    console.log('⚠️ No se encontró el switch principal.');
}
