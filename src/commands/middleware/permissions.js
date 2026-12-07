/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
// ═══════════════════════════════════════════════════════════════════
//  permissions.js — Middleware de permisos
//  Controla: ownerOnly, groupOnly, adminOnly (y admin del bot en grupo).
//  Devuelve el texto de error si no pasa, o null si puede ejecutar.
// ═══════════════════════════════════════════════════════════════════

import { isAdmin, getCachedMeta } from "#serialize";
import * as lid from "#lib/lid";
import { esOwner, esLid } from "#lib/owner-check";
// Los avisos de permisos los redacta el sistema de diseño, no cada
// middleware por su cuenta: una sola forma de decir cada cosa.
import { state } from "#lib/theme";

export async function checkPermissions(sock, ctx, cmd, engine) {
  const ownerJid = engine?.getOwnerJid ? engine.getOwnerJid() : null;

  if (cmd.ownerOnly) {
    // Si estamos en un grupo y el remitente llegó como @lid, aprender
    // primero las parejas del grupo antes de rechazar al dueño.
    if (ctx.isGroup && esLid(ctx.senderId)) {
      const meta =
        ctx._facts?.groupMetadata ||
        getCachedMeta(ctx.chatId) ||
        (await sock?.groupMetadata?.(ctx.chatId).catch(() => null));
      if (meta?.participants) lid.aprenderDeGrupo(meta);
    }
    const isOwnerUser =
      !!ctx._facts?.isOwner ||
      (ctx.isOwner ? !!ctx.isOwner(ownerJid) : false) ||
      esOwner({
        msg: {
          key: ctx.key || ctx.full?.key || {},
          sender: ctx.senderId,
          senderPn: ctx.senderPn,
          senderLid: ctx.senderLid,
        },
        sock,
        senderId: ctx.senderId,
        extra: ownerJid ? [ownerJid] : [],
      });
    if (!isOwnerUser) {
      return state("onlyOwner");
    }
  }

  if (cmd.groupOnly && !ctx.isGroup) {
    return state("onlyGroup");
  }

  if (cmd.adminOnly) {
    if (!ctx.isGroup) return state("onlyGroup");
    const admin =
      typeof ctx._facts?.isAdmins === "boolean"
        ? ctx._facts.isAdmins
        : await isAdmin(sock, ctx.chatId, ctx.senderId);
    const ownerBypass =
      !!ctx._facts?.isOwner ||
      (ctx.isOwner ? !!ctx.isOwner(ownerJid) : false) ||
      esOwner({
        msg: { key: ctx.key || ctx.full?.key || {}, sender: ctx.senderId, senderPn: ctx.senderPn, senderLid: ctx.senderLid },
        sock,
        senderId: ctx.senderId,
        extra: ownerJid ? [ownerJid] : [],
      });
    if (!admin && !ownerBypass) return state("onlyAdmin");
  }

  if (cmd.botAdmin) {
    if (!ctx.isGroup) return state("onlyGroup");
    // JID real del bot (userPart dentro de isAdmin normaliza :device/@server)
    const botJid = sock?.user ? sock.user.id : "";
    const botAdmin =
      typeof ctx._facts?.isBotAdmins === "boolean"
        ? ctx._facts.isBotAdmins
        : await isAdmin(sock, ctx.chatId, botJid);
    if (!botAdmin) return state("botNotAdmin");
  }

  return null;
}

export default checkPermissions;
