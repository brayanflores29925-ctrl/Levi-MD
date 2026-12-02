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
      
    if (cmd === 'simi' || cmd === 'llama' || cmd === 'chatgpt' || cmd === 'gpt') {
      if (!text) return m.reply('Uso: .' + cmd + ' <pregunta>');
      await m.reply('💭 *Pensando...*');
      const prompt = cmd === 'simi' ? 'Responde como SimSimi, un loro gracioso. Usuario: ' + text : text;
      try {
        const res = await fetch('https://text.pollinations.ai/' + encodeURIComponent(prompt) + '?model=openai');
        const respuesta = await res.text();
        return m.reply(respuesta.trim());
      } catch (e) {
        return m.reply('❌ Error de conexión con la IA.');
      }
    }
    
    
    if (cmd === 'clima') {
      if (!text) return m.reply('Uso: .clima <ciudad>');
      try {
        const res = await fetch('https://wttr.in/' + encodeURIComponent(text) + '?format=j1');
        const data = await res.json();
        const curr = data.current_condition[0];
        return m.reply('🌤️ *Clima en ' + text + '*\n🌡️ Temp: ' + curr.temp_C + '°C\n💨 Viento: ' + curr.windspeedKmph + ' km/h\n💧 Humedad: ' + curr.humidity + '%');
      } catch (e) { return m.reply('❌ No encontré esa ciudad.'); }
    }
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
