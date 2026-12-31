import assert from 'node:assert/strict';
import { test } from 'node:test';
import { initials, press, repoName, settle, start } from '../mods/omarchy-switcher/pick.js';

const row = (...list) => list.map(([address, number]) => ({ address, number }));
const rows = [row(['a1', 1], ['a2', 2], ['a4', 4]), row(['w1', 1], ['w2', 2])];
const keys = (state, ...list) => list.reduce((s, key) => press(s, rows, key).state, state);

test('opens on the previous terminal, and each row on its last one', () => {
  assert.deepEqual(start(rows, { now: 'a2', back: 'w2', agent: 'a2', other: 'w2' }), { row: 1, at: ['a2', 'w2'] });
  assert.deepEqual(start(rows, { now: 'w1', back: 'w2', agent: 'a4', other: 'w1' }), { row: 1, at: ['a4', 'w2'] });
});

test('without a previous one, opens on the other kind, or beside the only kind there is', () => {
  assert.deepEqual(start(rows, { now: 'a1', agent: 'a1' }), { row: 1, at: ['a1', 'w1'] });
  assert.deepEqual(start(rows, { now: 'shell', back: 'shell2', agent: 'a2' }), { row: 0, at: ['a2', 'w1'] });
  assert.deepEqual(start([rows[0], []], { now: 'a1', agent: 'a1' }), { row: 0, at: ['a2', null] });
  assert.deepEqual(start([row(['a1', 1]), []], { now: 'a1', agent: 'a1' }), { row: 0, at: ['a1', null] });
});

const at = { row: 0, at: ['a1', 'w1'] };

test('up and down change rows, each keeping its place; left and right wrap', () => {
  assert.deepEqual(keys(at, 'right', 'down', 'right', 'up'), { row: 0, at: ['a2', 'w2'] });
  assert.deepEqual(keys(at, 'left'), { row: 0, at: ['a4', 'w1'] });
  assert.deepEqual(keys(at, 'l', 'j', 'l', 'k', 'h'), { row: 0, at: ['a1', 'w2'] });
  assert.deepEqual(keys(at, 'up'), at);
  assert.equal(press(at, [rows[0], []], 'down').state.row, 0, 'an empty row is no place to be');
});

test('enter goes to the highlight, a digit to that number in the row, escape closes', () => {
  assert.deepEqual(press(at, rows, 'enter'), { go: 'a1' });
  assert.deepEqual(press(at, rows, '4'), { go: 'a4' });
  assert.deepEqual(press(at, rows, '3'), { state: at }, 'no agent 3');
  assert.deepEqual(press({ ...at, row: 1 }, rows, '2'), { go: 'w2' });
  assert.deepEqual(press(at, rows, 'escape'), { close: true });
  assert.equal(press(at, rows, 'x'), null);
});

test('n goes to the next agent that needs the person, wrapping, from either row', () => {
  const agents = rows[0].map((c) => ({ ...c, status: c.address === 'a1' ? 'idle' : 'blocked' }));
  const n = (state) => press(state, [agents, rows[1]], 'n').state;
  assert.deepEqual(n(at), { row: 0, at: ['a2', 'w1'] });
  assert.deepEqual(n(n(at)), { row: 0, at: ['a4', 'w1'] });
  assert.deepEqual(n(n(n(at))), { row: 0, at: ['a2', 'w1'] });
  assert.deepEqual(n({ row: 1, at: ['a2', 'w2'] }), { row: 0, at: ['a2', 'w2'] });
  assert.deepEqual(press(at, rows, 'n'), { state: at }, 'none waits');
});

test('a card that closes meanwhile gives up the highlight, and an emptied row too', () => {
  assert.deepEqual(settle({ row: 0, at: ['gone', 'w2'] }, rows), { row: 0, at: ['a1', 'w2'] });
  assert.deepEqual(settle({ row: 1, at: ['a2', 'w2'] }, [rows[0], []]), { row: 0, at: ['a2', null] });
  assert.equal(press(settle(at, [[], []]), [[], []], 'enter'), null);
});

test('a tab named after its repo and the space is called after the repo', () => {
  assert.equal(repoName('loadouts my-change', 'my-change'), 'loadouts');
  assert.equal(repoName('api', 'my-change'), 'api');
  assert.deepEqual(['loadouts', 'herdr-omarchy', 'x', '…'].map(initials), ['LO', 'HO', 'X', '?']);
});
