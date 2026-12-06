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
