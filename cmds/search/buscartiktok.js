import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';

const COOKIE_FILE = path.join(process.cwd(), 'cookies', 'tiktok_cookies.txt');
const COOKIE_FILE_ALT = path.join(process.cwd(), 'cookies.txt');

function getCookieFile() {
  if (fs.existsSync(COOKIE_FILE)) return COOKIE_FILE;
  if (fs.existsSync(COOKIE_FILE_ALT)) return COOKIE_FILE_ALT;
  return null;
}

function runYtDlp(args) {
  return new Promise((res) => {
    const p = spawn('yt-dlp', args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '', err = '';
    p.stdout.on('data', d => out += d);
    p.stderr.on('data', d => err += d);
    p.on('close', code => res({ code, out, err }));
    p.on('error', e => res({ code: 1, out: '', err: String(e) }));
  });
}

export default {
  command: ['buscartiktok', 'ttsearch', 'buscartt'],
  category: 'search',
  description: 'Busca videos en TikTok por nombre y los envia. Usa cookies como YouTube.',
  run: async ({ msg, sock, args, usedPrefix }) => {
    if (!args[0]) {
      return msg.reply(`🎵 *Buscar videos en TikTok*\n\nEscribe: *${usedPrefix}buscartiktok <busqueda>*\n\nEjemplo: *${usedPrefix}buscartiktok Edit Clan Aburame*`);
    }
    const cookieFile = getCookieFile();
    if (!cookieFile) {
      return msg.reply(`❌ *Faltan las cookies de TikTok*\n\nHacé los mismos pasos que con YouTube:\n1. Entrá a TikTok en Chrome\n2. Exportá las cookies con la extensión\n3. Guardalo como *cookies/tiktok_cookies.txt*\n4. Volvé a probar *${usedPrefix}buscartiktok ${args.join(' ')}*`);
    }
    const query = args.join(' ').trim();
    await msg.react('🔍');
    try {
      // 1. Buscar 3 videos con yt-dlp, igual que YouTube, usando la cookie
      const search = await runYtDlp(['--cookies', cookieFile, '--get-id', '--no-warnings', `tiktoksearch3:${query}`]);
      const ids = search.out.split('\n').map(s => s.trim()).filter(Boolean).slice(0, 3);
      if (!ids.length) {
        await msg.react('❌');
        return msg.reply(`❌ No encontré videos para *${query}*. Puede ser que la cookie esté vencida, exportala de nuevo.`);
      }
      await msg.react('🎵');
      // 2. Descargar y mandar cada uno
      for (const id of ids) {
        const url = `https://www.tiktok.com/@x/video/${id}`;
        const tmp = path.join(process.cwd(), 'bin', '.tmp', `tt_${id}.mp4`);
        const dl = await runYtDlp(['--cookies', cookieFile, '-f', 'mp4', '-o', tmp, '--no-warnings', url]);
        if (fs.existsSync(tmp) && fs.statSync(tmp).size > 1024) {
          const buf = fs.readFileSync(tmp);
          await sock.sendMessage(msg.chat, { video: buf, mimetype: 'video/mp4', caption: `🎵 TikTok\n🔍 Búsqueda: ${query}\n🔗 ${url}` }, { quoted: msg });
          try { fs.unlinkSync(tmp); } catch {}
        } else {
          await msg.reply(`🎵 *${query}*\n🔗 ${url}`);
        }
      }
    } catch (e) {
      await msg.react('❌');
      await msg.reply(`❌ No pude buscar: ${e.message || e}`);
    }
  }
};
