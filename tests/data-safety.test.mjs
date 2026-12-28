// Nothing overwrites a settings.json that doesn't parse, and old close requests are never replayed.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

const load = async (file, deps) => {
  const body = (await readFile(new URL(file, import.meta.url), 'utf8')).replace(/^import .*;\n/gm, '').replace(/^export (?!default)/gm, '').replace('export default class', 'return class');
  return Function(...Object.keys(deps), body)(...Object.values(deps));
};
const deps = (text, out) => ({
  View: class {}, appHome: () => '/app', readTextFile: async () => text, writeTextFile: async (_f, next) => { out.wrote = next; },
  notify: (n) => { out.note = n; }, closeOverlay: () => {}, props: () => ({}), run: (...a) => { out.ran = a; }, settings: () => ({ dark: true }), hc: async () => ({}), window: () => ({}), theme: () => ({}),
});

test('Settings and Themes keep a settings.json with a mistake in it', async () => {
  for (const [text, saved] of [['{"font": "Fira",}', false], ['{"font": "Fira"}', true]]) {
    const a = {};
    const Settings = await load('../mods/omarchy-settings/main.js', deps(text, a));
    let done;
    new Settings().change((s) => { s.sounds = false; }, { spawn: (f) => { done = f({ notify() {} }); }, notify() {} });
    await done;
    const b = {};
    const Themes = await load('../mods/omarchy-themes/main.js', deps(text, b));
    await new Themes().pick({ name: 'x', light: true });
    if (saved) {
      assert.deepEqual(JSON.parse(a.wrote), { font: 'Fira', sounds: false });
      assert.deepEqual(JSON.parse(b.wrote), { font: 'Fira', appearance: 'light' });
    } else for (const out of [a, b]) {
      assert.equal(out.wrote, undefined);
      assert.match(out.note.title, /settings.json has a mistake/);
    }
  }
});

test('close requests left from before are dropped', async () => {
  let queue = [{ command: 'terminal.kill', args: { terminal: 't1' } }];
  const Close = await load('../mods/omarchy-close/main.js', { View: class {}, shared: () => queue, setShared: (_k, v) => { queue = v; } });
  new Close().init({}, { spawn() {} });
  assert.deepEqual(queue, []);
});

test('a tab is reopened in its own space, with its tree only when it holds the same panes', () => {
  execFileSync('python3', ['-c', `
import runpy
m = runpy.run_path('mods/omarchy-tabs/reopen.py')
calls = []
def app(command, **args):
    calls.append((command, args))
    return {'space': 'box/s1', 'tab': 'box/new', 'terminal': 'box/t9'} if command == 'tab.new' else {'terminal': 'box/t10'}
class Core:
    def __init__(self, on=None): self.on = on
    def call(self, method, **p):
        if method == 'doc.set':
            self.__class__.tab = p['value']['spaces'][0]['tabs'][0]
            return {}
        return {'version': 1, 'value': {'spaces': [{'id': 's1', 'tabs': [{'id': 'new', 'root': 'plain'}]}]}}
    def close(self): pass
m['restore'].__globals__.update(app=app, Core=Core)
leaf = lambda t: {'id': t, 'type': 'block', 'content': {'terminal': t}}
saved = {'space': 'box/s1', 'machine': 'box', 'shell': '/bin/sh', 'panes': [{'terminal': 't1'}, {'terminal': 't2'}]}
m['restore']({**saved, 'root': leaf('t1')})
assert calls[0] == ('tab.new', {'space': 'box/s1'}), calls
assert Core.tab['root'] == 'plain'
m['restore']({**saved, 'root': {'id': 'r', 'type': 'row', 'children': [leaf('t1'), leaf('t2')]}})
assert [c['content']['terminal'] for c in Core.tab['root']['children']] == ['t9', 't10']
`]);
});
