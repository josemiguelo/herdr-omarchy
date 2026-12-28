import assert from 'node:assert/strict';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { modEntries } from '../mods/omarchy-palette/mod-entries.js';

test('lists what mods add to the palette, and skips what it cannot open', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'palette-mods-'));
  const mod = async (name, json) => { await mkdir(path.join(root, 'mods', name), { recursive: true }); await writeFile(path.join(root, 'mods', name, 'mod.json'), json); };
  const opens = (name) => ({ title: `Open ${name}`, command: 'mod.open', args: { name }, words: 'x' });
  await mod('mine', JSON.stringify({ palette: [opens('mine'), opens('gone'), { title: 'Other', command: 'app.quit' }] }));
  await mod('broken', '{');
  await mod('plain', '{}');
  assert.deepEqual((await modEntries(root)).map((e) => [e.title, e.args, e.group]), [['Open mine', { name: 'mine' }, 'Mod']]);
});
