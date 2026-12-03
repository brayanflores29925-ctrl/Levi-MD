import test from 'node:test';
import assert from 'node:assert/strict';
import db from '../src/services/ginko-db.js';
import grupo from '../cmds/group/grupo.js';
import opciones from '../cmds/group/options.js';
import fantasmas from '../cmds/group/kickfantasmas.js';

test('opciones aceptan 1 y 0 para antilink y antispam', async () => {
  const oldGet = db.getChat, oldSet = db.setChat; const writes = [];
  db.getChat = () => ({}); db.setChat = (...args) => writes.push(args);
  const msg = { chat: 'g', reply: () => {} };
  const { default: base } = await import('../src/services/ginko-db.js');
  const oldSettings = base.getSettings; base.getSettings = () => ({});
  try {
    for (const [command, value] of [['antilink', '1'], ['antispam', '0']]) await opciones.run({ msg, sock: { user: { id: '1@s.whatsapp.net' } }, args: [value], usedPrefix: '.', command });
    assert.deepEqual(writes.map(x => [x[1], x[2]]), [['antilinks', 1], ['antispam', 0]]);
  } finally { db.getChat = oldGet; db.setChat = oldSet; base.getSettings = oldSettings; }
});

test('horario inválido no se guarda', async () => {
  const old = db.setChat; let saved = false, reply = '';
  db.setChat = () => { saved = true; };
  try {
    await grupo.run({ msg: { chat: 'g', reply: s => { reply = s; } }, sock: { _leviGroupSchedule: true }, args: ['cerrar', '99pm'], usedPrefix: '.' });
    assert.equal(saved, false); assert.match(reply, /Uso/);
  } finally { db.setChat = old; }
});

test('kickfantasmas no expulsa usuarios sin historial', async () => {
  const old = db.getChatUsers; db.getChatUsers = () => []; let removed = 0, reply = '';
  try {
    await fantasmas.run({ msg: { chat: 'g', reply: s => { reply = s; } }, sock: { user: { id: '1@s.whatsapp.net' }, groupMetadata: async () => ({ participants: [{ id: '2@s.whatsapp.net' }] }), groupParticipantsUpdate: async () => { removed++; } }, args: ['confirmar'], usedPrefix: '.' });
    assert.equal(removed, 0); assert.match(reply, /sin historial/);
  } finally { db.getChatUsers = old; }
});
