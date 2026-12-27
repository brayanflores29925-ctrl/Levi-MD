/**
 * Shin-MD - https://github.com/riokuroxi-svg/Shin-MD
 * Copyright (C) 2026 riokuroxi-svg
 * SPDX-License-Identifier: AGPL-3.0-only
 */
// rc14: evita cifrar dos veces al dispositivo que pidió un reenvío.
// Basado en WhiskeySockets/Baileys#2898; no modifica envíos normales.
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const target = process.argv[2] || path.join(__dirname, '..', 'node_modules', 'baileys', 'lib', 'Socket', 'messages-send.js');

// ── ¿SIGUE HACIENDO FALTA? ──────────────────────────────────────────────────
// Baileys 7.3 reescribió el camino de reenvío: el bloque de retry pasa por
// `patchForRecipients` y llama a `assertSessions([participant.jid])` antes de
// cifrar (lo que este parche añadía a mano). Con esa versión el parche no solo
// sobra: sus anclas ya no existen. Mismo criterio que el catálogo de
// patch-baileys.cjs: si upstream ya lo trae, el parche se retira.
function versionDeBaileys() {
  try {
    const raiz = path.resolve(path.dirname(target), '..', '..');
    return JSON.parse(fs.readFileSync(path.join(raiz, 'package.json'), 'utf8')).version || '0.0.0';
  } catch {
    return '0.0.0';
  }
}
function alMenos(version, minimo) {
  const a = version.match(/(\d+)\.(\d+)\.(\d+)/);
  const b = minimo.match(/(\d+)\.(\d+)\.(\d+)/);
  if (!a || !b) return false;
  for (let i = 1; i <= 3; i++) {
    if (Number(a[i]) !== Number(b[i])) return Number(a[i]) > Number(b[i]);
  }
  return true;
}
if (alMenos(versionDeBaileys(), '7.3.0')) {
  console.log('[patch-retry] lo trae la librería (' + versionDeBaileys() + '); no se aplica');
  process.exit(0);
}

const original = fs.readFileSync(target, 'utf8');
const marker = '// SHIN_RETRY_SINGLE_ENCRYPTION';
if (original.includes(marker)) {
  if (!original.includes('await assertSessions([participant.jid]);')) throw new Error('Parche de retry incompleto');
  console.log('[patch-retry] ya aplicado');
  process.exit(0);
}
const before = `            const { user, device } = jidDecode(participant.jid);
            devices.push({
                user,
                device,
                jid: participant.jid
            });`;
const after = `            // SHIN_RETRY_SINGLE_ENCRYPTION: el bloque de retry cifra al dispositivo.
            // No añadirlo también al fan-out normal.`;
const retry = `            if (isRetryResend) {
                const isParticipantLid = isLidUser(participant.jid);`;
const fixed = `            if (isRetryResend) {
                await assertSessions([participant.jid]);
                const isParticipantLid = isLidUser(participant.jid);`;
for (const anchor of [before, retry]) {
  if (original.split(anchor).length !== 2) throw new Error('La versión de Baileys no coincide con el parche seguro de retry');
}
const output = original.replace(before, after).replace(retry, fixed);
const temp = target + '.' + process.pid + '.mjs';
try {
  fs.writeFileSync(temp, output, { mode: 0o600 });
  execFileSync(process.execPath, ['--check', temp], { stdio: 'pipe' });
  fs.chmodSync(temp, fs.statSync(target).mode & 0o777);
  fs.renameSync(temp, target);
} finally { try { fs.unlinkSync(temp); } catch {} }
console.log('[patch-retry] cifrado único en reenvíos');
