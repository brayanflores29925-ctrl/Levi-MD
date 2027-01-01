/**
 * Levi-MD - base Shin-MD
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { esOwner } from "#lib/owner-check";

const confirmaciones = new Map();

function jidBase(jid = "") {
  return String(jid).split(":")[0];
}

async function obtenerGrupos(sock) {
  const grupos = await sock.groupFetchAllParticipating();
  return Object.entries(grupos || {});
}

async function cambiarComunidad(sock, abrir) {
  const grupos = await obtenerGrupos(sock);
  let exitosos = 0;
  let omitidos = 0;
  let errores = 0;

  const botJid = jidBase(sock.user?.id);

  for (const [jid, grupo] of grupos) {
    try {
      if (!jid.endsWith("@g.us")) continue;

      const participantes = grupo.participants || [];
      const bot = participantes.find(
        p => jidBase(p.id) === botJid
      );

      if (!bot || !bot.admin) {
        omitidos++;
        continue;
      }

      const cerrado = grupo.announce === true;

      if (abrir && !cerrado) {
        omitidos++;
        continue;
      }

      if (!abrir && cerrado) {
        omitidos++;
        continue;
      }

      await sock.groupSettingUpdate(
        jid,
        abrir ? "not_announcement" : "announcement"
      );

      exitosos++;

      // Evita enviar demasiadas solicitudes seguidas.
      await new Promise(resolve => setTimeout(resolve, 500));

    } catch {
      errores++;
    }
  }

  return { total: grupos.length, exitosos, omitidos, errores };
}

export default {
  command: ["cerrarcomunidad", "abrircomunidad"],
  category: "admin",
  description: "Cierra o abre todos los grupos donde está conectado Levi Bot.",
  ownerOnly: true,

  async run({ msg, sock, command, args, isOwner }) {
    if (!isOwner && !esOwner({ msg, sock })) {
      return msg.reply("⛔ Este comando es exclusivo del propietario.");
    }

    const cmd = String(command).toLowerCase();

    if (cmd === "cerrarcomunidad") {
      if (String(args[0] || "").toLowerCase() !== "confirmar") {
        try {
          const grupos = await obtenerGrupos(sock);
          const id = `${msg.sender}-${Date.now()}`;

          confirmaciones.set(msg.sender, id);

          setTimeout(() => {
            if (confirmaciones.get(msg.sender) === id) {
              confirmaciones.delete(msg.sender);
            }
          }, 60000);

          return msg.reply(
            `🔒 *CIERRE DE COMUNIDAD LEVI BOT*\n\n` +
            `Grupos detectados: *${grupos.length}*\n\n` +
            `Para confirmar el cierre de los grupos donde ` +
            `Levi Bot sea administrador, escribe:\n\n` +
            `*${msg.prefix || "."}cerrarcomunidad confirmar*\n\n` +
            `⏳ La confirmación dura 60 segundos.`
          );
        } catch (e) {
          return msg.reply(`❌ Error consultando los grupos: ${e.message}`);
        }
      }

      if (!confirmaciones.has(msg.sender)) {
        return msg.reply("⚠️ Primero ejecuta .cerrarcomunidad para solicitar confirmación.");
      }

      confirmaciones.delete(msg.sender);
    }

    if (cmd !== "cerrarcomunidad" && cmd !== "abrircomunidad") return;

    try {
      await msg.reply(
        cmd === "cerrarcomunidad"
          ? "🔒 Cerrando los grupos de la comunidad..."
          : "🔓 Abriendo los grupos de la comunidad..."
      );

      const r = await cambiarComunidad(
        sock,
        cmd === "abrircomunidad"
      );

      return msg.reply(
        `📊 *RESULTADO – LEVI BOT*\n\n` +
        `👥 Grupos detectados: *${r.total}*\n` +
        `✅ Procesados: *${r.exitosos}*\n` +
        `⏭️ Omitidos: *${r.omitidos}*\n` +
        `❌ Errores: *${r.errores}*\n\n` +
        (cmd === "cerrarcomunidad"
          ? "🔒 Operación de cierre finalizada."
          : "🔓 Operación de apertura finalizada.")
      );
    } catch (e) {
      return msg.reply(`❌ Error: ${e.message}`);
    }
  }
};
