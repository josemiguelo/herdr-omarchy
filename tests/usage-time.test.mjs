import assert from 'node:assert/strict';
import { test } from 'node:test';
import { H, DAY, clock, pace, resets, timeLeft, wedge } from '../mods/omarchy-ai-usage/time.js';

test('usage pace stays within the quota window', t => {
  const now = Date.parse('2030-01-01T12:00:00Z');
  t.mock.method(Date, 'now', () => now);
  const window = hours => ({ span: 5 * H, resets_at: new Date(now + hours * H).toISOString() });
  assert.equal(pace(window(2.5)), 0.5);
  assert.equal(pace(window(6)), 0);
  assert.equal(pace(window(-1)), 1);
  assert.equal(pace({}), null);
});

test('what is left until a reset reads as in Omarchy\'s agents panel', t => {
  const now = new Date(2030, 0, 1, 12, 0).getTime(); // a Tuesday, local time
  t.mock.method(Date, 'now', () => now);
  const min = 60e3, inMs = ms => ({ resets_at: new Date(now + ms).toISOString() });
  for (const [ms, text] of [[3 * DAY + 4 * H + 59 * min, '3d 4h'], [DAY, '1d 0h'], [DAY - 1, '23h 59m'], [2 * H + 30 * min, '2h 30m'],
    [H, '1h 0m'], [12 * min, '12m'], [20e3, '1m'], [0, 'now'], [-H, 'now']]) assert.equal(timeLeft(inMs(ms)), text);
  assert.equal(timeLeft({ resets_at: null }), '');
  assert.equal(resets(inMs(2 * H + 30 * min)), 'resets in 2h 30m, at 2:30 PM');
  assert.equal(resets(inMs(3 * DAY + 4 * H)), 'resets in 3d 4h, Friday at 4:00 PM');
  assert.match(resets({ monthly: true, resets_at: '2030-01-20' }), /^resets in 18d \d+h, .*20/);
  assert.equal(resets(inMs(-H)), 'resets now');
  assert.equal(resets({}), '');
});

test('times read in 12-hour form', () => {
  const at = (h, m) => new Date(2026, 10, 4, h, m).getTime();
  assert.equal(clock(at(0, 0)), '12:00 AM');
  assert.equal(clock(at(9, 5)), '9:05 AM');
  assert.equal(clock(at(12, 30)), '12:30 PM');
  assert.equal(clock(at(23, 59)), '11:59 PM');
});

test('a pie slice runs clockwise from the top', () => {
  assert.deepEqual(wedge(0.01)[0], [50, 50]);
  for (const [share, end] of [[0.25, [100, 50]], [0.5, [50, 100]], [0.75, [0, 50]]]) {
    const points = wedge(share);
    assert.deepEqual(points[1], [50, 0]);
    assert.deepEqual(points.at(-1), end);
  }
});
