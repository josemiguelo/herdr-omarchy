import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

const source = (await readFile(new URL('../mods/omarchy-settings/look.js', import.meta.url), 'utf8')).replace(/^import .*$/gm, '');

test('the Look page reads the layouts and themes once per draw, however many there are', async () => {
  // An element: every method takes anything and returns it.
  const el = new Proxy(() => {}, { get: () => el, apply: () => el });
  const calls = { layouts: 0, themes: 0 };
  const drawn = [];
  const names = ['main', 'omarchy', 'win98'];
  const all = [...Array(40)].map((_, i) => ({ name: `theme-${i}`, light: i % 2 === 0, colors: {} })).concat({ name: 'win98', light: true, colors: {} });
  globalThis.lookTest = {
    ...Object.fromEntries(['div', 'svg', 'image', 'v_flex', 'h_flex', 'heading', 'row', 'button', 'stepper', 'toggle', 'inputFrame'].map((k) => [k, () => el])),
    v_flex: () => new Proxy(el, { get: (_, k) => k === 'id' ? (id) => { drawn.push(id); return el; } : el }),
    Input: { new: () => el }, run() {}, fonts: () => [], settings: () => ({ zoom: 1 }), shared: () => 'omarchy', layout: () => ({}), layoutOptions: () => ({}),
    layouts: () => { calls.layouts++; return names; }, themes: () => { calls.themes++; return all; },
  };
  try {
    const names = Object.keys(globalThis.lookTest).join(', ');
    const { look } = await import(`data:text/javascript;base64,${Buffer.from(`const { ${names} } = globalThis.lookTest;\n${source}`).toString('base64')}`);
    look({ person: {}, previews: {}, previewsOf: 'main\nwin98\nomarchy', loadPreviews() {} }, {}, {});
    assert.deepEqual(calls, { layouts: 1, themes: 1 });
    const shown = drawn.filter((id) => id.startsWith('st-t-'));
    assert.equal(shown.length, 40, 'every theme but the one that is another layout\'s own');
    assert.ok(!shown.includes('st-t-win98'));
  } finally { delete globalThis.lookTest; }
});
