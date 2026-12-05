import fs from 'fs';
import { spawn } from 'child_process';
import { enviar } from './stiksound.js';
import { prepararAudioParaSticker } from '../../src/lib/audioSticker.js';
import { borrarTemporal } from '../../src/lib/descargaSegura.js';
import { state } from '#lib/theme';
function correr(cmd, args) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { stdio: ['ignore','pipe','pipe'] });
    let err = '';
    p.stderr.on('data', d => err += d.toString());
    p.on('error', reject);
    p.on('close', code => code === 0 ? resolve() : reject(new Error(err || `ffmpeg ${code}`)));
  });
}
export default {
  command: ['saudios'],
  category: 'stickers',
  description: 'Sticker con sonido del mismo video.',
  run: async ({ msg, sock, usedPrefix }) => {
    try {
      const target = msg.quoted || msg;
      const buf = await target.download?.().catch(() => null);
      if (!buf || !buf.length) return await msg.reply(`❌ Mandá un video con *${usedPrefix}s2* o respondé a un video con *${usedPrefix}s2*`);
      await msg.react('⏳');
      fs.mkdirSync('./tmp', { recursive: true });
      const base = `./tmp/s2-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const input = base + '.mp4';
      const webpPath = base + '.webp';
      fs.writeFileSync(input, Buffer.from(buf));
      await correr('ffmpeg', ['-y','-i',input,'-vf','scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000','-an','-fps_mode','passthrough','-c:v','libwebp_anim','-preset','picture','-compression_level','6','-q:v','70','-loop','0', webpPath]);
      const stickerBuf = fs.readFileSync(webpPath);
      let preparado = null;
      try {
        const audioCrudo = base + '_crudo.mp3';
        await correr('ffmpeg', ['-y','-i',input,'-vn','-ac','1','-ar','48000', audioCrudo]);
        preparado = await prepararAudioParaSticker(audioCrudo);
        await borrarTemporal(audioCrudo).catch(()=>{});
      } catch { preparado = null; }
      await borrarTemporal(input).catch(()=>{});
      await borrarTemporal(webpPath).catch(()=>{});
      if (!preparado) {
        await msg.react('✅');
        return await sock.sendMessage(msg.chatId, { sticker: stickerBuf }, { quoted: msg.full });
      }
      try { return await enviar({ msg, sock, sticker: { buffer: stickerBuf, animado: true }, preparado, sonido: { nombre: 'sonido del video' } }); }
      finally { await borrarTemporal(preparado.ruta).catch(()=>{}); }
    } catch (e) { return await msg.reply(state('error', { detail: e?.message || 'algo salió mal' })); }
  },
};
