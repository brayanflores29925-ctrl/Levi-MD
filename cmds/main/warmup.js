/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
import { getDatabase } from "#db";
import { sendNativeQuickReply } from "#lib/native-reply";

export default {
  name: "warmup",
  aliases: ["tope", "limite", "limit"],
  category: "main",
  description: "Consulta o ajusta el límite diario de envíos",
  usage: ".warmup [on|off]",
  cooldown: 5,
  priority: true,
  ownerOnly: true,
  async handler(sock, ctx, engine) {
    const th = engine?.getThrottler?.();
    if (!th?.getStats) return "❌ El motor no expone el throttler.";
    const arg = String(ctx?.arg || "").trim().toLowerCase();
    const prefix = ctx?.usedPrefix || ".";
    if (arg && !["on", "activar", "off", "desactivar", "confirmar"].includes(arg)) {
      return `Usa ${prefix}warmup, ${prefix}warmup off o ${prefix}warmup on.`;
    }
    if (["on", "activar", "confirmar"].includes(arg)) {
      if (!th.setWarmUpEnabled) return "❌ El motor no permite cambiar el límite.";
      const enabled = arg !== "confirmar";
      getDatabase().settings.set("warmup_enabled", enabled);
      th.setWarmUpEnabled(enabled);
      engine?.getSendQueue?.()?.wake?.();
    }
    const s = th.getStats();
    const unlimited = s.warmUpEnabled === false || s.dailyLimit >= 1e9;
    const q = engine?.getSendQueue?.();
    const last = q?.getStats?.()?.ultimoEnvio;
    const body = [
      "╭───  🛡️ *WARM-UP*  ───╮",
      `│ Estado: *${unlimited ? "SIN TOPE DIARIO" : "LÍMITE ACTIVO"}*`,
      unlimited ? `│ Envíos hoy: *${s.msgsToday}*` : `│ Hoy: *${s.msgsToday} / ${s.dailyLimit}*`,
      `│ Día: *${s.day}* · Cola: *${q?.length?.() ?? 0}*`,
      ...(!unlimited ? [`│ 🎵 ≈ *${Math.floor(Math.max(0, s.dailyLimit - s.msgsToday) / 3)}* usos de .play`] : []),
      ...(last ? [`│ Último: cola ${last.colaMs} ms · envío ${last.envioMs} ms`] : []),
      "╰────────────────────╯",
      "",
      "⚠️ *Advertencia:* quitar el límite aumenta el riesgo de restricciones o bloqueo de WhatsApp. Sus límites propios siguen aplicando.",
      "El intervalo entre envíos permanece activo.",
      ...(arg === "off" || arg === "desactivar" ? ["", "¿Confirmas que quieres quitar el límite diario?"] : []),
      "",
      `> ${prefix}warmup off · ${prefix}warmup on`,
    ].join("\n");
    const buttons = arg === "off" || arg === "desactivar"
      ? [{ text: "⚠️ Confirmar: quitar límite", id: `${prefix}warmup:confirmar` }, { text: "Cancelar", id: `${prefix}warmup` }]
      : unlimited
        ? [{ text: "🛡️ Activar límite", id: `${prefix}warmup:on` }]
        : [{ text: "⚠️ Desactivar límite", id: `${prefix}warmup:off` }];
    if (sock && ctx?.chatId) {
      const result = await sendNativeQuickReply({ sock, jid: ctx.chatId, body, title: "", quoted: ctx.full, buttons });
      if (result.sent) return;
    }
    return body + (arg === "off" || arg === "desactivar" ? `\n> Para confirmar: ${prefix}warmup confirmar` : "");
  },
};
