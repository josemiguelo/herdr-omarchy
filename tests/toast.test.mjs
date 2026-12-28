import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

const source = (await readFile(new URL('../mods/omarchy-toast/main.js', import.meta.url), 'utf8')).replace(/^import .*$/gm, '');

// Opens a notification: whether it closed by itself, and the texts it drew.
async function open(notification) {
  const texts = [], closed = [];
  const el = new Proxy(() => {}, { get: (_, k) => (...args) => {
    if (k === 'child' && typeof args[0] === 'string') texts.push(args[0]);
    if (k === 'when' && args[0]) args[1](el);
    return el;
  } });
  globalThis.toastTest = {
    View: class {}, UI: {}, run() {}, theme: () => ({}), closeOverlay: (id) => closed.push(id), props: () => ({ overlay: 7, ...notification }),
    ...Object.fromEntries(['surface', 'div', 'image', 'v_flex', 'h_flex'].map((k) => [k, () => el])),
  };
  try {
    const names = Object.keys(globalThis.toastTest).join(', ');
    const { default: Toast } = await import(`data:text/javascript;base64,${Buffer.from(`const { ${names} } = globalThis.toastTest;\n${source}\n// ${Math.random()}`).toString('base64')}`);
    const toast = new Toast();
    toast.init({}, { spawn: (f) => f() });
    toast.render({});
    return { closed, texts };
  } finally { delete globalThis.toastTest; }
}

test('a key for a tab or space that is not there says nothing', async () => {
  for (const [title, body] of [['tab.select:5 failed', 'no such tab'], ['space.select:5 failed', 'no such space'], ['tab.select failed', 'no such tab']])
    assert.deepEqual(await open({ title, body, level: 'error' }), { closed: [7], texts: [] });
});

test('every other notification still shows', async () => {
  for (const [title, body] of [['tab.select:5 failed', 'something else'], ['tab.select:5 failed', 'no such space'], ['tab.close failed', 'no such tab'], ['Agent done', 'x']]) {
    const { closed, texts } = await open({ title, body, level: 'error' });
    assert.deepEqual(closed, []);
    assert.ok(texts.includes(title) && texts.includes(body), title);
  }
});
