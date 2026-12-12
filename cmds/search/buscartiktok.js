export default {
  command: ['buscartiktok', 'ttsearch', 'buscartt'],
  category: 'search',
  description: 'Busca videos en TikTok por nombre y los envia.',
  run: async ({ msg, sock, args, usedPrefix }) => {
    if (!args[0]) {
      return msg.reply(`🎵 *Buscar videos en TikTok*\n\nEscribe: *${usedPrefix}buscartiktok <busqueda>*\n\nEjemplo: *${usedPrefix}buscartiktok Edit Clan Aburame*\n\n⚠️ *${usedPrefix}tiktok <link>* sigue siendo para descargar por enlace.`);
    }
    const query = args.join(' ').trim();
    await msg.react('🔍');
    try {
      const url = `https://www.tikwm.com/api/feed/search?keywords=${encodeURIComponent(query)}&count=3`;
      const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
      const json = await res.json();
      const videos = json?.data?.videos || json?.data || [];
      if (!videos.length) {
        await msg.react('❌');
        return msg.reply(`❌ No encontré videos para *${query}*`);
      }
      await msg.react('🎵');
      for (const v of videos.slice(0, 3)) {
        const play = v.play || v.wmplay;
        const title = v.title || v.desc || query;
        const author = v.author?.nickname || v.author?.unique_id || 'TikTok';
        const nick = v.author?.unique_id ? `@${v.author.unique_id}` : '';
        if (!play) continue;
        const caption = `🎵 *${title}*\n👤 ${author} ${nick}\n🔍 Búsqueda: ${query}`;
        try {
          await sock.sendMessage(msg.chat, { video: { url: play }, caption, mimetype: 'video/mp4' }, { quoted: msg });
        } catch {
          await msg.reply(`${caption}\n🔗 ${play}`);
        }
      }
    } catch (e) {
      await msg.react('❌');
      await msg.reply(`❌ No pude buscar en TikTok: ${e.message || e}`);
    }
  }
};
