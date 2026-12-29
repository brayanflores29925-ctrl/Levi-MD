/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Kanshi 監視 — comando de ADMIN (única salida visible de Kanshi, solo el dueño).
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 *
 * Kanshi nunca habla con los usuarios: este comando es la excepción de
 * observación para el DUEÑO (ownerOnly): estado, bitácora, limpieza manual,
 * prueba del motor y marcado de fallos (alimentan la autogestión).
 */

import { spawnSync } from "node:child_process";
import path from "node:path";
import { enviarEstadoIntegrado, tabla, texto } from "../../src/lib/menu-kit/rich.js";
import db from "../../src/services/ginko-db.js";
import { quickReply, sendInteractive } from "#interactive";
import { getVerifiedQuoted } from "../../src/lib/contextBuilder.js";

const RAIZ = path.resolve(import.meta.dirname, "..", "..");

/**
 * Reentreno dirigido en JS (el camino soportado en este repositorio, donde no
 * se publica el pipeline Python del autoloop). Requiere el respaldo local del
 * modelo; si falta, el script lo dice y no escribe nada.
 */
function reentrenarJs() {
  const script = path.join(RAIZ, "scripts", "kanshi-entrenar.mjs");
  const r = spawnSync(process.execPath, [script], {
    cwd: RAIZ,
    encoding: "utf8",
    timeout: 20 * 60_000,
    maxBuffer: 4 * 1024 * 1024,
  });
  if (r.error) return `No pude ejecutar el reentreno JS: ${r.error.message}`;
  const salida = `${r.stdout || ""}${r.stderr || ""}`.trim();
  const lineas = salida.split("\n").slice(-12).join("\n");
  return `Reentreno JS (salida ${r.status ?? "?"}).\n${lineas || "sin salida"}`;
}

export default {
  name: "kanshi",
  aliases: ["監視"],
  category: "owner",
  description: "Panel interno de Kanshi: estado, bitácora, operaciones y pruebas",
    usage: ".kanshi estado | metricas | bitacora [n] | limpiar | probar <texto> | reset @user | feedback <si|no> <texto> | reentrenar | autoloop [on|off|estado] | on|off (en grupo: solo ese grupo · en privado: maestro, solo dueño)",
  cooldown: 3,
  ownerOnly: false,
  groupOnly: false,
  adminOnly: false,

  async handler(sock, ctx, engine) {
    const kanshi = engine?.getKanshi?.() ?? globalThis.__kanshi;
    if (!kanshi) return "Kanshi no está inicializado en este arranque.";

    const subRaw = String(ctx.args[0] || "estado").toLowerCase();
    const sub = subRaw.startsWith(":") ? subRaw.slice(1) : subRaw;
    const soloDigits = (v) => String(v || "").replace(/\D/g, "");
    const yoDigits = soloDigits(ctx.senderId || ctx.sender);
    const esDueno = ctx.isOwner === true ||
      (!!yoDigits && soloDigits(engine?.getOwnerJid?.()) === yoDigits);
    const esAdminGrupo = async () => {
      if (!ctx.isGroup) return false;
      try {
        const md = await sock.groupMetadata(ctx.chatId);
        return (md.participants || []).some((pp) =>
          (soloDigits(pp.id) === yoDigits || soloDigits(pp.phoneNumber) === yoDigits) &&
          (pp.admin === "admin" || pp.admin === "superadmin"));
      } catch { return false; }
    };
    const kanshiEnEsteGrupo = () => {
      try { return db.getChat(ctx.chatId)?.kanshi === 1; } catch { return false; }
    };
    // Subcomandos internos: solo el dueño. on/off/estado en grupo: admins del
    // grupo o el dueño (los revisa cada bloque).
    if (!esDueno && ["metricas", "bitacora", "limpiar", "probar", "feedback", "reentrenar", "autoloop", "reset"].includes(sub)) {
      return "🔒 Ese subcomando de Kanshi es solo del dueño del bot.";
    }
    // En el grupo, `.kanshi` sin argumentos abre el menú con botones.
    if (!ctx.args[0] && ctx.isGroup && (esDueno || await esAdminGrupo())) {
      const activoAqui = kanshiEnEsteGrupo();
      try {
        await sendInteractive(sock, ctx.chatId, {
          body: `🛡️ *Kanshi en este grupo*\n\nEstado aquí: *${activoAqui ? "ACTIVADO 🟢" : "APAGADO ⚪"}* (por defecto viene apagado)\n\nAl activarlo solo borra en silencio los enlaces malos: Telegram, TikTok, cripto/estafa y acortadores raros. Sin strikes ni expulsiones.\n\nInterruptor maestro del bot: *${kanshi.cfg.filtros.activos ? "encendido" : "apagado"}*`,
          footer: "Kanshi · interruptor por grupo",
          buttons: [
            quickReply("🟢 Activar aquí", "kanshi:on"),
            quickReply("🔴 Desactivar aquí", "kanshi:off"),
            quickReply("📊 Estado", "kanshi:estado"),
          ],
          hoja: { titulo: "Kanshi en este grupo", boton: "Ver opciones", divisiones: [3] },
          quoted: ctx.full,
        });
        return null;
      } catch { /* si el interactivo no sale, sigue el estado en texto */ }
    }

    if (sub === "estado") {
      if (ctx.isGroup && !esDueno) {
        const activoAqui = kanshiEnEsteGrupo();
        return `🛡️ *Kanshi en este grupo:* ${activoAqui ? "*ACTIVADO 🟢*" : "*APAGADO ⚪*"}
Solo borra enlaces malos (Telegram, TikTok, cripto/estafa y acortadores raros), en silencio y sin expulsar a nadie.
${activoAqui ? "Un admin puede apagarlo con *.kanshi off*." : "Un admin puede activarlo con *.kanshi on*."}`;
      }
      const e = kanshi.estado();
      const r = kanshi.ops.ultimoResumen?.();
      await enviarEstadoIntegrado(
        sock,
        ctx.chatId,
        [
          texto("監視 Kanshi — estado"),
          tabla("Estado", [
            ["Campo", "Valor"],
            ["Motor", `${e.motor} · modelo v${e.versionModelo ?? "?"}`],
            ["Tareas", e.tareas.join(", ") || "-"],
            ["Filtros silenciosos", `${e.filtros} (strikes máx ${kanshi.cfg.filtros.maxWarns}, kicks máx ${kanshi.cfg.filtros.maxKicksPorHoraGrupo}/h por grupo)`],
            ...(ctx.isGroup ? [["Kanshi en este grupo", kanshiEnEsteGrupo() ? "ACTIVADO 🟢" : "APAGADO ⚪"]] : []),
            ["Operaciones", `${e.ops} cada ${kanshi.cfg.ops.intervaloMin} min · válvula purga ${kanshi.cfg.ops.maxBorradosPorCiclo}/ciclo`],
            ["Instancia", e.instancia],
            ["Caché de decisiones", `${e.cache} entradas`],
            ["Dedupe", `${e.dedupe} ids`],
            ["Strikes", `${e.strikes.usuarios} usuarios en ${e.strikes.grupos} grupos`],
            ["Config", e.avisosConfig?.length ? `⚠️ ${e.avisosConfig.join(" · ")}` : "sin avisos"],
            ["Último ciclo", r ? `${r.ts} — ${r.resumen}${r.disco_libre_mb != null ? ` · disco libre ${r.disco_libre_mb} MB` : ""}` : "aún ninguno"],
            ["Bitácora", kanshi.bitacora.archivo],
          ]),
        ],
        {
          cita: getVerifiedQuoted(),
          botones: [
            { id: "kanshi metricas", text: "📈 Métricas" },
            { id: "kanshi bitacora", text: "📜 Bitácora" },
            { id: "warmup", text: "🎛️ Warmup" },
          ],
        },
      );
      return null;
    }


    if (sub === "metricas") {
      const m = kanshi.metricas.snapshot();
      const acciones = Object.entries(m.acciones).map(([t, a]) => `${t}: ${a.delete} borrados, ${a.kick} expulsiones`).join(" · ") || "ninguna";
      const subs = [
        texto("監視 Kanshi — métricas (desde el arranque)"),
        tabla("Métricas", [
          ["Campo", "Valor"],
          ["Uptime", `${m.uptimeS}s`],
          ["Procesados", String(m.procesados)],
          ["Acciones", acciones],
          ["Reviews (dudosos sin sanción)", String(m.reviews)],
          ["Inocentes", String(m.inocentes)],
          ["Caché (aciertos)", String(m.cacheAciertos)],
          ["Duplicados ignorados", String(m.duplicados)],
          ["Kicks contenidos por válvula", String(m.valvulasKick)],
          ["Errores", String(m.errores)],
          ["Latencia decisión", `media ${m.latenciaMs.media} ms · p50 ${m.latenciaMs.p50} ms · p95 ${m.latenciaMs.p95} ms`],
          ["Ciclos ops", String(m.ciclosOps)],
          ["Ops totales", `temps ${m.opsTotales.temporalesBorrados} · descargas ${m.opsTotales.descargasBorradas} · respaldos ${m.opsTotales.sesionesRespaldadas} · logs ${m.opsTotales.logsRotados}`],
          ["Ejecución anterior", m.historico ? `${m.historico.ts} — ${m.historico.procesados} procesados` : "sin histórico"],
        ]),
        texto(`distribución de probs (deriva global): [${m.histProbs.join(", ")}]`),
        texto(
          `silent_delete: ${Object.entries(m.silentDeletes).map(([t, n]) => `${t}:${n}`).join(" · ") || "ninguno"} · feedback TP: ${Object.entries(m.feedbackTP).map(([t, n]) => `${t}:${n}`).join(" · ") || "-"} · FP: ${Object.entries(m.feedbackFP).map(([t, n]) => `${t}:${n}`).join(" · ") || "-"}`,
        ),
      ];
      if (Object.keys(m.histProbsPorTarea || {}).length) {
        subs.push(texto(`deriva por tarea: ${Object.entries(m.histProbsPorTarea).map(([t, v]) => `${t}=[${v.join(",")}]`).join(" · ")}`));
      }
      await enviarEstadoIntegrado(sock, ctx.chatId, subs, {
        cita: getVerifiedQuoted(),
        botones: [
          { id: "kanshi estado", text: "監視 Estado" },
          { id: "kanshi bitacora", text: "📜 Bitácora" },
          { id: "warmup", text: "🎛️ Warmup" },
        ],
      });
      return null;
    }

    if (sub === "bitacora") {
      const n = Math.min(30, Number(ctx.args[1]) || 10);
      const filas = kanshi.bitacora.ultimas(n);
      if (!filas.length) return "Bitácora vacía.";
      return filas.map(e =>
        `${e.ts.slice(11, 19)} [${e.dominio}/${e.accion}] p=${e.prob} ${e.route}${e.ejecutado ? " ✔" : ""} — ${String(e.route_reason).slice(0, 70)}`
      ).join("\n");
    }

    if (sub === "limpiar") {
      const r = kanshi.cicloOps();
      if (!r) return "El ciclo falló; revisa la bitácora.";
      return `Ciclo ejecutado (${r.duracion_ms} ms)\n${r.resumen}\n` +
        `temps: ${r.temporales.revisados} revisados, ${r.temporales.borrados} borrados, ${r.temporales.zona_gris} en zona gris\n` +
        `descargas: ${r.descargas.revisados} revisadas, ${r.descargas.borrados} borradas\n` +
        `sesiones: ${r.sesiones.sanas}/${r.sesiones.verificadas} sanas, ${r.sesiones.respaldos} respaldos, ${r.sesiones.restauradas} restauradas`;
    }

    if (sub === "probar") {
      const entrada = ctx.args.slice(1).join(" ");
      if (!entrada) return "Uso: .kanshi probar <texto>";
      if (!kanshi.runtime.backendImpl) return "Motor no cargado.";
      const out = await kanshi.runtime.decide(entrada);
      return Object.entries(out.answers).map(([t, a]) =>
        `${t}: p=${a.prob} ${a.yes ? "SÍ" : "no"} set={${a.prediction_set.join(",")}} ${a.route}\n  ${a.route_reason}`
      ).join("\n") + `\n(OOD: ${out.unbound}, dist ${out.ood_distance})`;
    }

    if (sub === "feedback") {
      // Uso: .kanshi feedback <si|no> <texto...>
      // Cierra el bucle de deriva: escribe la cola feedback.jsonl (consumida por
      // el reentreno autoloop) y marca el caso como TP (si) o FP (no).
      const marca = (ctx.args[1] || "").toLowerCase();
      const entrada = ctx.args.slice(2).join(" ");
      if (!["si", "no", "1", "0", "s", "n"].includes(marca)) return "Uso: .kanshi feedback <si|no> <texto>";
      if (!entrada) return "Uso: .kanshi feedback <si|no> <texto>";
      const tarea = kanshi.cfg.filtros.tareas[0] || "default";
      const etiqueta = (marca === "si" || marca === "1" || marca === "s") ? 1 : 0;
      const r = kanshi.enviarFeedback({ texto: entrada, tarea, etiqueta });
      if (!r.ok) return `Feedback no registrado: ${r.razon}`;
      return `Feedback registrado en ${r.ruta} (tarea: ${tarea}, etiqueta: ${etiqueta === 1 ? "TP" : "FP"}).`;
    }

    if (sub === "reentrenar") {
      // Sin el pipeline Python (no publicado en este repo), el camino soportado
      // es el reentreno dirigido en JS.
      if (kanshi.autoloop.disponible === false) return reentrenarJs();
      // Con autoloop: gate de recursos + lock + nice.
      const r = kanshi.autoloop.ejecutarReentreno(true);
      if (!r.ok) return `Reentreno no ejecutado: ${r.razon}`;
      const res = r.res || {};
      const auc = res.auc ? `AUC ${res.auc.base?.toFixed?.(3) ?? res.auc.base}→${res.auc.new?.toFixed?.(3) ?? res.auc.new}` : "";
      return `Reentreno ${res.accepted ? "ACEPTADO" : "RECHAZADO"} (guardia A/B).\n  ${res.reason || ""}${auc ? `\n  ${auc}` : ""}`;
    }

    if (sub === "autoloop") {
      const ac = (ctx.args[1] || "estado").toLowerCase();
      if (ac === "on" || ac === "off") {
        const v = ac === "on";
        kanshi.autoloop.setActivado(v);
        return `Autoloop: scheduler ${v ? "ACTIVADO" : "APAGADO"} (kill switch).`;
      }
      const e = kanshi.autoloop.estadoPanel();
      return [
        `監視 Kanshi — autoloop`,
        `incluido: ${e.disponible ? "sí (pipeline Python)" : "no — reentrena con node scripts/kanshi-entrenar.mjs"}`,
        `activado: ${e.activado ? "sí" : "NO (kill switch)"} · modo: ${e.modo} · ventana: ${e.ventana}`,
        `dentro de ventana: ${e.dentro_ventana ? "sí" : "NO"} · cooldown pasado: ${e.cooldown_pasado ? "sí" : "NO"}`,
        `recursos: disco ${e.recursos.free != null ? e.recursos.free + "MB" : "?"} · RAM ${e.recursos.ram != null ? e.recursos.ram + "MB" : "?"} ${e.recursos.ok ? "(suficiente)" : "(insuficiente: " + (e.recursos.falta || []).join(", ") + ")"}`,
        `último reentreno: ${e.ultimo_train} — ${e.ultimo_razon}`,
        `ejecuciones: ${e.ejecuciones} · repo: ${e.repo_root}`,
      ].join("\n");
    }

    if (sub === "reset") {
      const objetivo = ctx.mentions?.[0] || ctx.arg.split(" ")[1];
      if (!objetivo) return "Uso: .kanshi reset @usuario (en el grupo donde estés)";
      return kanshi.strikes.reset(ctx.chatId, objetivo)
        ? `Strikes de ${objetivo} reseteados.`
        : `Sin strikes registrados para ${objetivo} en este grupo.`;
    }

    if (sub === "on" || sub === "off") {
      const activar = sub === "on";
      if (ctx.isGroup) {
        // En el grupo: interruptor SOLO de este grupo (admins del grupo o dueño).
        if (!esDueno && !(await esAdminGrupo())) {
          return "🔒 Solo un admin de este grupo o el dueño del bot puede cambiar Kanshi aquí.";
        }
        db.setChat(ctx.chatId, "kanshi", activar ? 1 : 0);
        kanshi.bitacora.log("nucleo", "toggle_grupo", ctx.chatId, 1, "auto",
          `Kanshi ${activar ? "ACTIVADO" : "DESACTIVADO"} en este grupo por ${ctx.senderId || ctx.sender}`, true);
        return activar
          ? "🟢 *Kanshi ACTIVADO en este grupo.*\nSolo borrará en silencio los enlaces malos (Telegram, TikTok, cripto/estafa y acortadores raros). Sin strikes ni expulsiones. Apágalo con *.kanshi off*."
          : "🔴 *Kanshi DESACTIVADO en este grupo.* No filtrará mensajes aquí. Enciéndelo con *.kanshi on*.";
      }
      // En privado: interruptor maestro (solo el dueño).
      if (!esDueno) return "🔒 El interruptor maestro de Kanshi es solo del dueño (en privado).";
      kanshi.cfg.filtros.activos = activar;
      kanshi.cfg.ops.activas = activar;
      kanshi.bitacora.log("nucleo", "toggle", "filtros+ops", 1, "auto",
        `filtros y operaciones ${activar ? "ACTIVADOS" : "APAGADOS"} por el dueño`, true);
      return `Kanshi: filtros y operaciones ${activar ? "ACTIVADOS" : "APAGADOS"}.`;
    }

    return "Subcomandos: estado | metricas | bitacora [n] | limpiar | probar <texto> | reset @user | feedback <si|no> <texto> | reentrenar | autoloop [on|off|estado] | on | off";
  },
};
