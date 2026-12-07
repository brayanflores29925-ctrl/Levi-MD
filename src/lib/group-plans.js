/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 * Parte de Shin-MD. Mantener este header es obligatorio por AGPL.
 */
import { getDatabase } from "#db";

const KEY = "group_plans";
const THREE_DAYS = 3 * 86400000;
const TEN_HOURS = 10 * 3600000;

function readPlans() {
  const value = getDatabase().settings.get(KEY);
  return value && typeof value === "object" && !Array.isArray(value) ? value : {};
}

function savePlans(plans) {
  getDatabase().settings.set(KEY, plans);
}

async function getAdmins(sock, jid) {
  try {
    const metadata = await sock.groupMetadata(jid);
    return (metadata.participants || [])
      .filter(p => p.admin === "admin" || p.admin === "superadmin")
      .map(p => p.id || p.jid)
      .filter(Boolean);
  } catch {
    return [];
  }
}

async function sendNotice(sock, jid, message) {
  const admins = await getAdmins(sock, jid);
  const mentions = admins;
  const tags = admins.map(id => "@" + id.split("@")[0]).join(" ");
  await sock.sendMessage(jid, {
    text: tags ? message + "\n\n" + tags : message,
    ...(mentions.length ? { mentions } : {}),
  });
}

let timer = null;
let activeSocket = null;
let checking = false;

export function startGroupPlanWatcher(sock) {
  activeSocket = sock;

  if (timer) clearInterval(timer);

  const check = async () => {
    if (checking || !activeSocket) return;
    checking = true;

    try {
      const plans = readPlans();
      const now = Date.now();

      for (const [jid, original] of Object.entries(plans)) {
        if (!original || !Number.isFinite(Number(original.expiresAt))) continue;

        const plan = { ...original };
        const remaining = Number(plan.expiresAt) - now;

        if (remaining <= 0) {
          if (!plan.expiryNoticeSent) {
            try {
              await sendNotice(activeSocket, jid,
                "⚠️ El plan de este grupo ha vencido. Levi-MD se retirará del grupo.");
              plan.expiryNoticeSent = true;
              plans[jid] = plan;
              savePlans(plans);
            } catch {}
          }

          try {
            await activeSocket.groupLeave(jid);
            delete plans[jid];
            savePlans(plans);
          } catch {
            // Se conserva el plan para volver a intentar salir.
          }
          continue;
        }

        if (remaining <= TEN_HOURS && !plan.warned10h) {
          try {
            await sendNotice(activeSocket, jid,
              "⏳ Aviso: el plan de este grupo vence en menos de 10 horas.");
            plan.warned10h = true;
            plans[jid] = plan;
            savePlans(plans);
          } catch {}
          continue;
        }

        if (remaining <= THREE_DAYS && remaining > TEN_HOURS && !plan.warned3d) {
          try {
            await sendNotice(activeSocket, jid,
              "📅 Aviso: faltan menos de 3 días para que venza el plan de este grupo.");
            plan.warned3d = true;
            plans[jid] = plan;
            savePlans(plans);
          } catch {}
        }
      }
    } catch (err) {
      console.error("[GroupPlans] " + (err.message || err));
    } finally {
      checking = false;
    }
  };

  check();
  timer = setInterval(check, 60000);
  timer.unref?.();
}
