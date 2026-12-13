import fs from 'fs';
import path from 'path';
export default {
  command: ['fbcookie', 'setfbcookie', 'fbcookies'],
  category: 'downloads',
  description: 'Guardar cookies de Facebook para bajar videos privados.',
  isOwner: true,
  run: async ({ msg, args }) => {
    const cookies = args.join(' ').trim();
    if (!cookies) return msg.reply('《✧》 Pegá las cookies.\n\nEjemplo:\n.fbcookie c_user=1000...; xs=...; sb=...;');
    if (!cookies.includes('c_user') || !cookies.includes('xs')) {
      return msg.reply('《✧》 Esas cookies no parecen de Facebook. Tienen que tener c_user y xs.');
    }
    const dir = 'data';
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'fb_cookies.txt'), cookies);
    return msg.reply('《✧》 Cookies de Facebook guardadas ✅\nAhora probá:\n.fb https://www.facebook.com/share/159aATVAYXu/');
  }
};
