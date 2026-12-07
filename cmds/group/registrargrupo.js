/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
import { getDatabase } from "#db";

const DAY = 86400000;

export default {
  name: "registrargrupo",
  aliases: ["registrar", "reggrupo"],
  category: "group",
  description: "Registrar o renovar el plan de un grupo",
  usage: ".registrargrupo <duración>",
  groupOnly: true,

  async handler(sock, ctx, engine) {
    const owner = typeof ctx.isOwner === "function"
      && ctx.isOwner(engine?.getOwnerJid?.());

    if (!owner && !ctx.fromMe) {
      return sock.sendMessage(ctx.chatId, {
        text: "🚫 Solo el propietario o el propio bot puede registrar planes."
      }, { quoted: ctx.full });
    }

    const text = String(ctx.text || "").trim();
    const remainder = text.replace(
      /^[.!#/]?(?:registrargrupo|registrar|reggrupo)\b/i, ""
    ).trim();

    const duration = String(
      Array.isArray(ctx.args) ? (ctx.args[0] || remainder.split(/\s+/)[0] || "") : remainder.split(/\s+/)[0] || ""
    ).trim();

    const match = /^(\d+)(m|h|d|y)?$/i.exec(duration);
    if (!match || Number(match[1]) < 1) {
      return sock.sendMessage(ctx.chatId, {
        text: "⚠️ Indica una duración válida. Ejemplos: .registrargrupo 30d, .registrargrupo 12h, .registrargrupo 1y. Si no indicas unidad, se usan días."
      }, { quoted: ctx.full });
    }

    const amount = Number(match[1]);
    const unit = (match[2] || "d").toLowerCase();
    const multiplier = {
      m: 60000,
      h: 3600000,
      d: DAY,
      y: 365 * DAY,
    }[unit];

    const expiresAt = Date.now() + amount * multiplier;
    if (!Number.isSafeInteger(expiresAt) || !Number.isFinite(expiresAt)) {
      return sock.sendMessage(ctx.chatId, {
        text: "⚠️ La duración indicada es demasiado grande."
      }, { quoted: ctx.full });
    }

    const db = getDatabase();
    const plans = db.settings.get("group_plans") || {};

    plans[ctx.chatId] = {
      expiresAt,
      warned3d: false,
      warned10h: false,
      expiryNoticeSent: false,
      registeredAt: Date.now(),
    };

    db.settings.set("group_plans", plans);

    const fecha = new Date(expiresAt).toLocaleString("es-HN", {
      timeZone: "America/Tegucigalpa",
      dateStyle: "long",
      timeStyle: "short",
    });

    return sock.sendMessage(ctx.chatId, {
      text: "✅ *Plan del grupo registrado*\n\n"
        + "Duración: " + amount + unit + "\n"
        + "Vencimiento: " + fecha
    }, { quoted: ctx.full });
  }
};
