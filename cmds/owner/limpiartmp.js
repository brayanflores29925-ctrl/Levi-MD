/**
 * Levi-MD - .limpiartmp
 * Limpia /tmp/shin-* que es lo que llena el disco del panel
 */
import { exec } from "node:child_process";
import { promisify } from "node:util";
const execAsync = promisify(exec);
export const command = ["limpiartmp", "cleantmp", "limpiar"];
export const owner = true;
export default async function handler(m, { conn, reply }) {
  try {
    const before = await execAsync("df -h /tmp | tail -n 1").catch(()=>({stdout:"?"}));
    await execAsync("rm -rf /tmp/shin-* /tmp/*.mp4 /tmp/*.mp3 /tmp/*.webm /tmp/*.m4a /tmp/prueba* 2>/dev/null; echo ok");
    const after = await execAsync("df -h /tmp | tail -n 1; du -sh /tmp 2>/dev/null").catch(()=>({stdout:"?"}));
    await reply(`┏━▣ 🧹 *LIMPIEZA TMP*\n┃ Antes: ${before.stdout.trim()}\n┃ Después:\n┃ ${after.stdout.trim().replace(/\n/g,"\n┃ ")}\n┗━▣ Listo, ya podés bajar de nuevo`);
  } catch(e){
    await reply("Falló limpieza: " + String(e.message).slice(0,300));
  }
}
