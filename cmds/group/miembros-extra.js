/**
 * Levi-MD - base Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
// Invitaciones y miembros (5 comandos nuevos; revokeinvite/leavegroup/joingroup ya van en revoke/leave/join):
// joinrequests, approvejoin, rejectjoin, addmode, vergrupo

import { soloDigitos } from "#lib/owner-check";
import { state } from "#lib/theme";

function normalizarListaParticipantes(args, msg) {
  const out = new Set();
  for (const j of msg.mentionedJid || []) out.add(j);
  if (msg.quoted?.sender) out.add(msg.quoted.sender);
  for (const token of args) {
    const clean = String(token || "").replace(/[^\d@a-z.]/gi, "");
    if (clean.includes("@")) {
      out.add(clean);
    } else {
      const d = soloDigitos(token);
      if (d.length >= 8 && d.length <= 15) out.add(`${d}@s.whatsapp.net`);
    }
  }
  return [...out];
}

export default {
  command: ["joinrequests", "approvejoin", "rejectjoin", "addmode", "vergrupo"],
  category: "group",
  description: "Gestiona solicitudes de ingreso, modo de adición y vista previa de grupos.",
  usage: ".joinrequests · .approvejoin <num|all> · .rejectjoin <num|all> · .addmode all_member_add|admin_add · .vergrupo <link>",
  async run({ msg, sock, command, args, isAdmins, isBotAdmins, isOwner, usedPrefix }) {
    const cmd = String(command || "").toLowerCase();

    // ── vergrupo funciona tanto en privado como en grupo ─────────────
    if (cmd === "vergrupo") {
      const raw = args.join(" ").trim();
      const match = raw.match(/chat\.whatsapp\.com\/([A-Za-z0-9]{10,32})/i) || raw.match(/^([A-Za-z0-9]{18,30})$/);
      if (!match) {
        if (msg.isGroup) {
          const meta = await sock.groupMetadata(msg.chat).catch(() => null);
          if (!meta) return msg.reply("⚠️ No pude leer la información de este grupo.");
          const admins = (meta.participants || []).filter((p) => p.admin).length;
          return msg.reply(
            `📋 *Información del grupo*\n\n` +
            `• *Nombre:* ${meta.subject || "(sin nombre)"}\n` +
            `• *ID:* \`${meta.id}\`\n` +
            `• *Miembros:* ${(meta.participants || []).length} (${admins} admins)\n` +
            `• *Solo admins escriben:* ${meta.announce ? "Sí 🔒" : "No 🔓"}\n` +
            `• *Solo admins editan:* ${meta.restrict ? "Sí" : "No"}\n` +
            `• *Aprobación de ingreso:* ${meta.joinApprovalMode ? "Activada" : "Desactivada"}\n` +
            `• *Efímeros:* ${meta.ephemeralDuration ? `${meta.ephemeralDuration}s` : "Desactivados"}\n` +
            `• *Descripción:*\n${(meta.desc || "Sin descripción").slice(0, 600)}`,
          );
        }
        return msg.reply(`Uso: *${usedPrefix}vergrupo https://chat.whatsapp.com/CODIGO*`);
      }
      try {
        if (typeof sock.groupGetInviteInfo !== "function") {
          return msg.reply("⚠️ Esta versión del conector no soporta vista previa por enlace.");
        }
        const info = await sock.groupGetInviteInfo(match[1]);
        const fecha = info?.creation ? new Date(info.creation * 1000).toLocaleDateString("es-ES") : "desconocida";
        return msg.reply(
          `🔍 *Vista previa del grupo*\n\n` +
          `• *Nombre:* ${info?.subject || "(sin nombre)"}\n` +
          `• *ID:* \`${info?.id || "?"}\`\n` +
          `• *Miembros:* ${info?.size ?? info?.participants?.length ?? "?"}\n` +
          `• *Creado:* ${fecha}\n` +
          `• *Solo admins:* ${info?.announce ? "Sí 🔒" : "No 🔓"}\n` +
          `• *Aprobación:* ${info?.joinApprovalMode ? "Requerida" : "Libre"}\n` +
          `• *Descripción:*\n${(info?.desc || "Sin descripción").slice(0, 600)}`,
        );
      } catch (e) {
        return msg.reply(state("error", { detail: e?.message || "enlace inválido o revocado" }));
      }
    }

    // El resto requiere grupo + admin + botAdmin
    if (!msg.isGroup) return msg.reply(state("onlyGroup"));
    if (!isAdmins && !isOwner) return msg.reply(state("onlyAdmin"));
    if (!isBotAdmins) return msg.reply(state("botNotAdmin"));

    try {
      if (cmd === "joinrequests") {
        if (typeof sock.groupRequestParticipantsList !== "function") {
          return msg.reply("⚠️ Esta versión de Baileys no soporta listar solicitudes.");
        }
        const reqs = (await sock.groupRequestParticipantsList(msg.chat)) || [];
        if (!reqs.length) return msg.reply("📭 No hay solicitudes de ingreso pendientes.");
        const mentions = [];
        const lines = reqs.map((r, i) => {
          const jid = r.jid || r.id || "";
          if (jid) mentions.push(jid);
          const num = soloDigitos(jid) || jid.split("@")[0];
          const fecha = r.request_time ? new Date(Number(r.request_time) * 1000).toLocaleString("es-ES") : "";
          return `${i + 1}. +${num} (@${num})${fecha ? ` · ${fecha}` : ""}`;
        });
        return msg.reply(
          `📥 *Solicitudes pendientes (${reqs.length})*\n\n${lines.join("\n")}\n\n` +
          `_Aprobar: ${usedPrefix}approvejoin <número|all>_\n` +
          `_Rechazar: ${usedPrefix}rejectjoin <número|all>_`,
          { mentions },
        );
      }

      if (cmd === "approvejoin" || cmd === "rejectjoin") {
        if (typeof sock.groupRequestParticipantsUpdate !== "function") {
          return msg.reply("⚠️ Esta versión de Baileys no soporta gestionar solicitudes.");
        }
        const action = cmd === "approvejoin" ? "approve" : "reject";
        let targets = [];
        if ((args[0] || "").toLowerCase() === "all" || (args[0] || "").toLowerCase() === "todos") {
          const reqs = (await sock.groupRequestParticipantsList(msg.chat)) || [];
          targets = reqs.map((r) => r.jid || r.id).filter(Boolean);
          if (!targets.length) return msg.reply("📭 No hay solicitudes pendientes.");
        } else {
          targets = normalizarListaParticipantes(args, msg);
        }
        if (!targets.length) {
          return msg.reply(`Uso: *${usedPrefix}${cmd} <número|@mención|all>*`);
        }
        await sock.groupRequestParticipantsUpdate(msg.chat, targets, action);
        return msg.reply(
          action === "approve"
            ? `✅ Aprobada(s) *${targets.length}* solicitud(es) de ingreso.`
            : `❌ Rechazada(s) *${targets.length}* solicitud(es) de ingreso.`,
        );
      }

      if (cmd === "addmode") {
        const mode = (args[0] || "").toLowerCase();
        const map = {
          all_member_add: "all_member_add",
          all: "all_member_add",
          todos: "all_member_add",
          admin_add: "admin_add",
          admins: "admin_add",
          admin: "admin_add",
        };
        const resolved = map[mode];
        if (!resolved) {
          return msg.reply(
            `⚙️ *Modo para añadir miembros*\n\n` +
            `• *${usedPrefix}addmode all_member_add* — cualquier miembro puede añadir\n` +
            `• *${usedPrefix}addmode admin_add* — solo administradores`,
          );
        }
        if (typeof sock.groupMemberAddMode !== "function") {
          return msg.reply("⚠️ Esta versión de Baileys no soporta `groupMemberAddMode`.");
        }
        await sock.groupMemberAddMode(msg.chat, resolved);
        return msg.reply(
          resolved === "all_member_add"
            ? "🔓 Ahora *todos los miembros* pueden añadir participantes al grupo."
            : "🔒 Ahora *solo los administradores* pueden añadir participantes al grupo.",
        );
      }
    } catch (e) {
      return msg.reply(state("error", { detail: e?.message || String(e) }));
    }
  },
};
