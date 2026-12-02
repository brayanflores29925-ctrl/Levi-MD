let handler = async (m, context = {}) => {
  // Buscamos la conexión (conn) de forma segura para evitar el error
  const conn = context.conn || m.client || global.conn;
  const text = context.text || m.text || '';
  const usedPrefix = context.usedPrefix || m.prefix || '.';
  const command = context.command || m.command || '';

  if (!conn) return; // Si no hay conexión, no hacer nada

  const responder = async (txt) => conn.sendMessage(m.chat, { text: txt }, { quoted: m });

  // --- 1. INTELIGENCIA ARTIFICIAL (Con "Pensando...") ---
  if (['simi', 'llama', 'chatgpt', 'gpt'].includes(command)) {
    if (!text) return responder(`Uso: ${usedPrefix}${command} <pregunta>`);
    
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

  // --- 2. GOOGLE (5 Resultados + Foto de lo que pidieron) ---
  if (command === 'google') {
    if (!text) return responder(`Uso: ${usedPrefix}google <búsqueda>`);
    await responder('🔍 *Buscando en Google...*');
    
    try {
      // A) Extraer 5 resultados de DuckDuckGo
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

      // B) Generar una foto representativa con IA
      const imgUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(text + ', high quality photo, detailed')}?width=768&height=768&nologo=true&seed=${Date.now()}`;

      // C) Enviar la foto con los resultados abajo
      try {
        return await conn.sendMessage(m.chat, { 
          image: { url: imgUrl }, 
          caption: `🔍 *Resultados de Google para:* ${text}\n\n` + resultsText 
        }, { quoted: m });
      } catch (imgErr) {
        // Si la imagen falla, envía solo el texto
        return responder(`🔍 *Resultados para:* ${text}\n\n` + resultsText);
      }
      
    } catch (e) {
      return responder(`❌ Error al buscar. Prueba aquí:\nhttps://www.google.com/search?q=${encodeURIComponent(text)}`);
    }
  }

  // --- 3. CLIMA ---
  if (command === 'clima') {
    if (!text) return responder(`Uso: ${usedPrefix}clima <ciudad>`);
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
    if (!text) return responder(`Uso: ${usedPrefix}wikipedia <tema>`);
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
    if (!text) return responder(`Uso: ${usedPrefix}horoscopo <signo>`);
    const frases = ['Hoy es un buen día para tomar decisiones.', 'La energía fluye a tu favor.', 'Podrías recibir una noticia inesperada.', 'Es momento de cuidar tu salud.', 'Una conversación pendiente te dará claridad.'];
    return responder(`🔮 *Horóscopo para ${text.toUpperCase()}*\n\n${frases[Math.floor(Math.random() * frases.length)]}`);
  }
};

handler.command = ['simi', 'llama', 'chatgpt', 'gpt', 'google', 'clima', 'wikipedia', 'horoscopo'];
export default handler;
