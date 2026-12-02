let handler = async (m, { conn, text, usedPrefix, command }) => {
  if (!text && command !== 'horoscopo') {
    return conn.reply(m.chat, `Uso: ${usedPrefix}${command} <texto>`, m);
  }

  const responder = async (txt) => conn.reply(m.chat, txt, m);

  // --- 1. INTELIGENCIA ARTIFICIAL (Pensando...) ---
  if (['simi', 'llama', 'chatgpt', 'gpt'].includes(command)) {
    await responder('💭 *Pensando...*');
    try {
      const prompt = command === 'simi' 
        ? 'Responde como SimSimi, un loro gracioso y sarcástico. Sé breve. Usuario dice: ' + text 
        : text;
      const res = await fetch('https://text.pollinations.ai/' + encodeURIComponent(prompt) + '?model=openai');
      const respuesta = await res.text();
      return responder((command === 'llama' ? '🦙 ' : '🤖 ') + respuesta.trim());
    } catch (e) {
      return responder('❌ Error de conexión con la IA.');
    }
  }

  // --- 2. GOOGLE (5 Resultados + Foto generada por IA) ---
  if (command === 'google') {
    await responder('🔍 *Buscando en Google...*');
    try {
      const res = await fetch('https://html.duckduckgo.com/html/?q=' + encodeURIComponent(text), { headers: { 'User-Agent': 'Mozilla/5.0' } });
      const html = await res.text();
      
      const regex = /<a rel="nofollow" class="result__a" href="([^"]+)">(.*?)<\/a>.*?<a class="result__snippet"[^>]*>(.*?)<\/a>/gs;
      let match;
      let resultsText = '';
      let count = 0;

      while ((match = regex.exec(html)) !== null && count < 5) {
        let url = match[1];
        if (url.startsWith('//duckduckgo.com/l/?uddg=')) {
          url = decodeURIComponent(url.split('uddg=')[1].split('&')[0]);
        }
        const title = match[2].replace(/<[^>]*>?/gm, '');
        let snippet = match[3] ? match[3].replace(/<[^>]*>?/gm, '') : '';
        if (snippet.length > 100) snippet = snippet.substring(0, 100) + '...';

        resultsText += `*${count + 1}.* ${title}\n🔗 ${url}\n📝 ${snippet}\n\n`;
        count++;
      }

      if (count === 0) {
        resultsText += `🔎 No pude extraer los resultados. Búscalo aquí:\nhttps://www.google.com/search?q=${encodeURIComponent(text)}`;
      }

      const imgUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(text + ', high quality photo, detailed')}?width=768&height=768&nologo=true&seed=${Date.now()}`;

      try {
        return await conn.sendMessage(m.chat, { 
          image: { url: imgUrl }, 
          caption: `🔍 *Resultados de Google para:* ${text}\n\n` + resultsText 
        }, { quoted: m });
      } catch (imgErr) {
        return responder(`🔍 *Resultados para:* ${text}\n\n` + resultsText);
      }
    } catch (e) {
      return responder(`❌ Error al buscar. Prueba aquí:\nhttps://www.google.com/search?q=${encodeURIComponent(text)}`);
    }
  }

  // --- 3. CLIMA ---
  if (command === 'clima') {
    try {
      const res = await fetch('https://wttr.in/' + encodeURIComponent(text) + '?format=j1');
      const data = await res.json();
      const curr = data.current_condition[0];
      return responder(`🌤️ *Clima en ${text}*\n\n🌡️ Temperatura: ${curr.temp_C}°C\n💨 Viento: ${curr.windspeedKmph} km/h\n💧 Humedad: ${curr.humidity}%`);
    } catch (e) {
      return responder('❌ No encontré esa ciudad.');
    }
  }

  // --- 4. WIKIPEDIA ---
  if (command === 'wikipedia') {
    try {
      const res = await fetch('https://es.wikipedia.org/w/api.php?action=query&list=search&srsearch=' + encodeURIComponent(text) + '&format=json&origin=*');
      const data = await res.json();
      if (data.query && data.query.search.length > 0) {
        const art = data.query.search[0];
        return responder(`📚 *${art.title}*\n🔗 https://es.wikipedia.org/wiki/${encodeURIComponent(art.title.replace(/ /g, '_'))}`);
      }
      return responder('❌ No encontré resultados en Wikipedia.');
    } catch (e) {
      return responder('❌ Error al consultar Wikipedia.');
    }
  }

  // --- 5. HORÓSCOPO ---
  if (command === 'horoscopo') {
    const frases = ['Hoy es un buen día para tomar decisiones.', 'La energía fluye a tu favor.', 'Podrías recibir una noticia inesperada.', 'Es momento de cuidar tu salud.', 'Una conversación pendiente te dará claridad.'];
    const signo = text || 'tu signo';
    return responder(`🔮 *Horóscopo para ${signo.toUpperCase()}*\n\n${frases[Math.floor(Math.random() * frases.length)]}`);
  }
};

handler.command = ['simi', 'llama', 'chatgpt', 'gpt', 'google', 'clima', 'wikipedia', 'horoscopo'];
export default handler;
