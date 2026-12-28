import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';

function render(mod, start, end, context, invoke = '') {
  const source = readFileSync(new URL(`../mods/omarchy-${mod}/main.js`, import.meta.url), 'utf8');
  const offset = source.indexOf(start);
  assert.notEqual(offset, -1);
  const limit = source.indexOf(end, offset);
  assert.notEqual(limit, -1);
  let tooltip;
  const children = [];
  const el = new Proxy({}, { get: (_, key) => (...args) => {
    if (key === 'tooltip') tooltip = args[0];
    if (key === 'child') children.push(args[0]);
    if (key === 'when' && args[0]) args[1](el);
    return el;
  } });
  vm.runInNewContext(source.slice(offset, limit) + invoke, { div: () => el, h_flex: () => el, svg: () => el, ...context });
  return { tooltip, children };
}

test('agent rows render local IDs and remote addresses, keeping the expanded remote badge', () => {
  for (const collapsed of [false, true]) {
    for (const address of ['t7', 'vps/t7']) {
      const result = render('agents', 'const row = (a, i, subs = []) => {', '\n    };', {
        agent: { address, space_name: 'Build' }, collapsed, borderW: 2, radius: 6, t: {}, detail: new Map(),
        icon: () => null, label: () => 'Build', place: () => 'Build', room: () => 100,
        since: () => null, status: () => null, squeezed: false, byPriority: false,
      }, '}; row(agent, 0);');
      assert.equal(result.tooltip, `Build · ${address}`);
      assert.equal(result.children.includes('vps'), !collapsed && address.startsWith('vps/'));
    }
  }
});

test('a child agent row shows its own core address', () => {
  const result = render('agents', 'h_flex()\n      .id(`sub-', '.pl(39)', { k: { address: 't8' } });
  assert.equal(result.tooltip, 't8');
});

test('tab hover shows all terminal panes but not mod panes or panes in other tabs', () => {
  const address = (terminal, tab = 'tab') => ({ terminal, tab, title: '', program: { name: terminal ? 'Shell' : 'Mod' } });
  const context = {
    c: { id: 'tab', name: '1' }, tabA: 190, tabW: 190, TAB_ICONS: 100,
    allPanes: [address('vps/t7'), address(null), address('vps/t8'), address('vps/t9', 'other')],
    allTerminals: [], numbered: [],
  };
  const { tooltip: label } = render('tabs', 'const item = (c, i) => {', '// The close button shows', context, '}; item(c, 0);');
  assert.match(label, /vps\/t7/);
  assert.match(label, /vps\/t8/);
  assert.doesNotMatch(label, /null|undefined|vps\/t9/);
});

test('a tab shows the number tab.select reaches it by: settled tabs are not counted, and there is none past nine', () => {
  const shown = [...Array(11)].map((_, i) => ({ id: `t${i}`, name: 'x', settled: i === 1 }));
  const numbers = shown.map((c) => render('tabs', 'const numbered = ', '        .when(icons.length > 0', {
    c, shown, tabA: 190, tabW: 190, TAB_ICONS: 100, borderW: 2, outerRadius: 8, t: {}, idle: '', hov: '', allPanes: [{ tab: c.id, terminal: 't7', title: '' }], allTerminals: [], shared: () => null,
  }, '}; item(c, 0);').children.find((x) => /^\d+$/.test(x)) ?? null);
  assert.deepEqual(numbers, ['1', null, '2', '3', '4', '5', '6', '7', '8', '9', null]);
});
