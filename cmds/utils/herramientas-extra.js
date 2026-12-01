const signos = [
  'aries', 'tauro', 'geminis', 'géminis', 'cancer', 'cáncer',
  'leo', 'virgo', 'libra', 'escorpio', 'sagitario',
  'capricornio', 'acuario', 'piscis'
];

const respuestas = [
  'Hoy puede ser un buen momento para aprender algo nuevo.',
  'Ten paciencia: algunas cosas necesitan su propio tiempo.',
  'Una conversación interesante podría alegrarte el día.',
  'Organiza tus ideas antes de tomar una decisión.',
  'Aprovecha las oportunidades para seguir aprendiendo.'
];

function limpiarHTML(texto = '') {
  return texto
    .replace(/<[^>]*>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .trim();
}

function escaparSVG(texto = '') {
  return texto.replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&apos;'
  })[c]);
}

export default {
  command: [
    'simi', 'llama', 'google', 'buscar',
    'wikipedia', 'clima', 'horoscopo', 'attp', 'attp2', 'attp3'
  ],
  category: 'utils',
  description: 'Herramientas, búsquedas e inteligencia artificial',
  cooldown: 3,

  run: async ({ msg, sock, args, text, command }) => {
    const entrada = (text || args?.join(' ') || '').trim();
    const cmd = String(command || '').toLowerCase();

    if (!entrada) {
      return msg.reply(`Uso: ${cmd} <texto>`);
    }

    try {
      // SIMI Y LLAMA
      if (cmd === 'simi' || cmd === 'llama') {
        const personalidad = cmd === 'simi'
          ? 'Responde como SimSimi, con humor, sarcasmo ligero y respuestas breves.'
          : 'Responde como un asistente de IA llamado Llama. Sé claro y útil.';

        const prompt = `${personalidad}\nUsuario: ${entrada}`;

        const modelo = cmd === 'simi' ? 'openai' : 'mistral';
        const url = 'https://text.pollinations.ai/' +
          encodeURIComponent(prompt) + '?model=' + modelo;

        const res = await fetch(url, {
          signal: AbortSignal.timeout(30000)
        });

        if (!res.ok) throw new Error('API de IA no disponible');

        const respuesta = (await res.text()).trim();
        if (!respuesta) throw new Error('Respuesta vacía');

        return msg.reply(
          (cmd === 'simi' ? '🤖 *SIMI*\n\n' : '🦙 *LLAMA*\n\n') +
          respuesta.slice(0, 4000)
        );
      }

      // GOOGLE / BUSCAR
      if (cmd === 'google' || cmd === 'buscar') {
        const url = 'https://html.duckduckgo.com/html/?q=' +
          encodeURIComponent(entrada);

        const res = await fetch(url, {
          headers: { 'User-Agent': 'Mozilla/5.0' },
          signal: AbortSignal.timeout(20000)
        });

        if (!res.ok) throw new Error('Búsqueda no disponible');

        const html = await res.text();
        const regex = /<a[^>]*class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
        const resultados = [];
        let match;

        while ((match = regex.exec(html)) !== null && resultados.length < 5) {
          let enlace = match[1];

          try {
            if (enlace.includes('uddg=')) {
              enlace = new URL(enlace, 'https://duckduckgo.com')
                .searchParams.get('uddg') || enlace;
            }
          } catch {}

          resultados.push(
            `🔹 *${limpiarHTML(match[2])}*\n${enlace}`
          );
        }

        if (!resultados.length) {
          return msg.reply(
            `No pude extraer resultados.\n\n🔎 Buscar en Google:\nhttps://www.google.com/search?q=${encodeURIComponent(entrada)}`
          );
        }

        return msg.reply(
          `🔎 *RESULTADOS DE BÚSQUEDA*\n\n${resultados.join('\n\n')}`
        );
      }

      // WIKIPEDIA
      if (cmd === 'wikipedia') {
        const url = 'https://es.wikipedia.org/w/api.php?action=query&list=search&srsearch=' +
          encodeURIComponent(entrada) + '&format=json&utf8=1&srlimit=1';

        const res = await fetch(url, {
          headers: { 'User-Agent': 'LeviMD/1.0' },
          signal: AbortSignal.timeout(20000)
        });

        if (!res.ok) throw new Error('Wikipedia no disponible');

        const data = await res.json();
        const articulo = data.query?.search?.[0];

        if (!articulo) return msg.reply('No encontré información sobre ese tema.');

        const resumenURL =
          'https://es.wikipedia.org/api/rest_v1/page/summary/' +
          encodeURIComponent(articulo.title.replace(/ /g, '_'));

        const resumenRes = await fetch(resumenURL, {
          headers: { 'User-Agent': 'LeviMD/1.0' },
          signal: AbortSignal.timeout(20000)
        });

        if (!resumenRes.ok) throw new Error('No se pudo obtener el resumen');

        const resumen = await resumenRes.json();

        return msg.reply(
          `📚 *${articulo.title}*\n\n` +
          `${resumen.extract || 'No hay resumen disponible.'}\n\n` +
          `🔗 ${resumen.content_urls?.desktop?.page || 'https://es.wikipedia.org'}`
        );
      }

      // CLIMA
      if (cmd === 'clima') {
        const url = 'https://wttr.in/' +
          encodeURIComponent(entrada) + '?format=j1';

        const res = await fetch(url, {
          signal: AbortSignal.timeout(20000)
        });

        if (!res.ok) throw new Error('Servicio del clima no disponible');

        const data = await res.json();
        const actual = data.current_condition?.[0];
        const dia = data.weather?.[0];

        if (!actual) throw new Error('Ciudad no encontrada');

        return msg.reply(
          `🌤️ *CLIMA EN ${entrada.toUpperCase()}*\n\n` +
          `🌡️ Temperatura: ${actual.temp_C} °C\n` +
          `🌡️ Sensación: ${actual.FeelsLikeC} °C\n` +
          `☁️ Estado: ${actual.weatherDesc?.[0]?.value || 'No disponible'}\n` +
          `💧 Humedad: ${actual.humidity}%\n` +
          `💨 Viento: ${actual.windspeedKmph} km/h\n` +
          `⬆️ Máxima: ${dia?.maxtempC ?? '?'} °C\n` +
          `⬇️ Mínima: ${dia?.mintempC ?? '?'} °C`
        );
      }

      // HORÓSCOPO
      if (cmd === 'horoscopo') {
        const signo = entrada.toLowerCase();

        if (!signos.includes(signo)) {
          return msg.reply(
            `Signos disponibles:\n${signos.join(', ')}`
          );
        }

        const frase = respuestas[
          Math.floor(Math.random() * respuestas.length)
        ];

        return msg.reply(
          `🔮 *HORÓSCOPO: ${signo.toUpperCase()}*\n\n` +
          `${frase}\n\n_Contenido recreativo._`
        );
      }

      // ATTP: STICKER DE TEXTO
      if (['attp', 'attp2', 'attp3'].includes(cmd)) {
        const sharp = (await import('sharp')).default;
        const color = cmd === 'attp' ? '#ffffff' :
          cmd === 'attp2' ? '#ffdf00' : '#ff69b4';

        const svg = `
          <svg width="512" height="512" xmlns="http://www.w3.org/2000/svg">
            <rect width="100%" height="100%" fill="#171717" rx="50"/>
            <text x="256" y="256"
              fill="${color}"
              font-size="58"
              font-weight="bold"
              font-family="Arial"
              text-anchor="middle"
              dominant-baseline="middle">
              ${escaparSVG(entrada.slice(0, 80))}
            </text>
          </svg>`;

        const buffer = await sharp(Buffer.from(svg))
          .webp({ quality: 85 })
          .toBuffer();

        return sock.sendMessage(
          msg.chat,
          { sticker: buffer },
          { quoted: msg }
        );
      }
    } catch (error) {
      console.error(`[HERRAMIENTAS] ${cmd}:`, error.message);
      return msg.reply(`❌ No se pudo ejecutar ${cmd}. Intenta más tarde.`);
    }
  }
};
