import test from 'node:test';
import assert from 'node:assert/strict';
import { consumirLimite, limpiarLimiteGrupo } from '../src/commands/limite-grupo.js';

test('cuenta por usuario y grupo, caduca y puede reiniciarse', () => {
  assert.equal(consumirLimite('grupo1', 'usuario', 2, 1, 1000).permitido, true);
  assert.equal(consumirLimite('grupo1', 'usuario', 2, 1, 2000).permitido, true);
  assert.deepEqual(consumirLimite('grupo1', 'usuario', 2, 1, 3000), { permitido: false, espera: 58 });
  assert.equal(consumirLimite('grupo1', 'otro', 2, 1, 3000).permitido, true);
  assert.equal(consumirLimite('grupo2', 'usuario', 2, 1, 3000).permitido, true);
  assert.equal(consumirLimite('grupo1', 'usuario', 2, 1, 61000).permitido, true);
  limpiarLimiteGrupo('grupo1');
  assert.equal(consumirLimite('grupo1', 'usuario', 2, 1, 61001).permitido, true);
});
