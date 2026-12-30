import assert from 'node:assert/strict';
import { test } from 'node:test';
import { WORKTREE, assign, destinations, visit } from '../mods/omarchy-bar/go.js';

const pane = (terminal, tab) => ({ pane: `p-${terminal}`, terminal, tab });
const live = (address, more = {}) => ({ address, state: 'live', status: null, labels: {}, ...more });
const review = { [WORKTREE]: '/repo' };

// One space with a split of two agents, helpers of the first, two worktrees and a plain Neovim; and another space.
const space = { id: 's1', tabs: [{ id: 'a' }, { id: 'w1' }, { id: 'n' }, { id: 'w2' }] };
const world = {
  agents: ['t1', 't2', 't9'].map((address) => ({ address })),
  panes: [pane('t1', 'a'), pane('t2', 'a'), pane(null, 'a'), pane('t3', 'w1'), pane('t4', 'n'), pane('t5', 'w2'), pane('t9', 'other'), pane('t10', 'other')],
  terminals: [
    live('t1'), live('t2'), live('t3', { labels: review }), live('t4'), live('t5', { labels: review }), live('t9'), live('t10', { labels: review }),
    live('h1', { parent: 't1', status: 'working' }),
    live('job', { parent: 't1' }), live('h2', { parent: 'job', status: 'idle' }),
    live('gone', { parent: 't1', status: 'done', state: 'finished' }),
    live('h9', { parent: 't9', status: 'working' }),
  ],
};

test('a space has its agents, each with its helpers, and its labelled worktrees; nothing of another space', () => {
  const to = destinations(space, world);
  assert.deepEqual(to.agents, ['t1', 'h1', 'h2', 't2']);
  assert.deepEqual(to.worktrees, ['t3', 't5']);
});

test('terminals that are each other\'s parent end the walk', () => {
  const loop = [live('x', { parent: 'y', status: 'idle' }), live('y', { parent: 'x', status: 'idle' }), live('z', { parent: 't1', status: 'idle' })];
  assert.deepEqual(destinations(space, { ...world, terminals: loop }).agents, ['t1', 'z', 't2']);
});

test('numbers stay when another closes, and a new one takes the free place', () => {
  const first = assign(undefined, ['a', 'b', 'c']);
  assert.deepEqual(first, ['a', 'b', 'c']);
  const closed = assign(first, ['a', 'c']);
  assert.deepEqual(closed, ['a', null, 'c']);
  assert.deepEqual(assign(closed, ['d', 'a', 'c']), ['a', 'd', 'c']);
  assert.deepEqual(assign(first, ['a']), ['a']);
});

const to = destinations(space, world);
const walk = (...addresses) => addresses.reduce((trail, a) => visit(trail, a, to), {});

test('the trail has the terminal before, whatever it is, and the last of each kind', () => {
  assert.deepEqual(walk('t2', 't3', 't4', 't5', 't5'), { now: 't5', back: 't4', agent: 't2', worktree: 't5' });
  assert.equal(walk('t3', 't5', 't3').back, 't5');
  assert.equal(walk('t3').back, undefined);
});

test('a closed terminal is not a place to go back to, and another space\'s focus leaves the trail alone', () => {
  const trail = walk('t3', 't5');
  const without = destinations(space, { ...world, panes: world.panes.filter((p) => p.terminal !== 't5') });
  assert.equal(visit(trail, 't1', without).back, 't3');
  assert.equal(visit(trail, 't3', without).back, undefined);
  assert.equal(visit(trail, 't9', to), trail);
});
