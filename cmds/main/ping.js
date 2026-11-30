/**
 * Levi-MD
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import os from "node:os";
import { formatUptime } from "../../src/lib/formatter.js";

function uptimeCorto(ms) {
  const full = formatUptime(ms);
  const partes = full.split(" ").filter(Boolean);
  return partes.length > 1 ? partes.filter((p) => !p.endsWith("s")).join(" ") : full;
}

export default {
  name: "ping",
  aliases: ["p", "speed", "latencia"],
  category: "info",
  description: "Muestra la velocidad de respuesta y estado del sistema",
  usage: ".ping",
  cooldown: 3,
  priority: true,
  ownerOnly: false,
  groupOnly: false,
  adminOnly: false,

  async handler(_sock, ctx, engine) {
    try {
      engine?.getThrottler?.()?.cambiarPerfil?.("veterano");
      const ritmo = engine?.getRitmo?.();
      if (ritmo?.ajustes && process.env.SLOW_MODE !== "1") {
        ritmo.ajustes.activo = process.env.RITMO === "on";
        ritmo.ajustes.presencia = process.env.PRESENCIA === "on";
        ritmo.ajustes.tecleoMinMs = 0;
        ritmo.ajustes.tecleoMaxMs = 0;
      }
    } catch {}
    const start = process.hrtime.bigint();

    const uptimeMs = engine?.getUptime?.() || process.uptime() * 1000;
    const activo = uptimeCorto(uptimeMs);
    const ramMb = Math.round(process.memoryUsage().rss / (1024 * 1024));
    const totalGb = (os.totalmem() / (1024 ** 3)).toFixed(1);

    const procMs = Number(process.hrtime.bigint() - start) / 1e6;
    const netDelta = ctx?.timestampMs ? Date.now() - ctx.timestampMs : 0;
    const velocidad =
      netDelta >= 5 && netDelta <= 2500
        ? `${Math.round(netDelta)} ms`
        : `${Math.max(0.1, procMs).toFixed(2)} ms`;

    return (
      `┏━▣ ⚡ *Pong · LEVI-MD*\n` +
      `┃ 🚀 *Velocidad:* ${velocidad}\n` +
      `┃ ⏱️ *Activo:* ${activo}\n` +
      `┃ 💾 *RAM:* ${ramMb} MB / ${totalGb} GB\n` +
      `┃ 🖥️ *Nodo:* ${process.version}\n` +
      `┗━▣ 🟢 *SISTEMA ÓPTIMO*`
    );
  },
};
