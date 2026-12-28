import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, readFile, readdir, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const script = fileURLToPath(new URL('../scripts/install.mjs', import.meta.url));
const install = (app, ...args) => promisify(execFile)('node', [script, ...args], { env: { ...process.env, HERDR_APP_HOME: app } });

test('installs, and keeps what is the person\'s', async () => {
  const app = await mkdtemp(path.join(tmpdir(), 'herdr-app-'));
  const at = (...p) => path.join(app, ...p);
  await assert.rejects(install(app), /open Herdr once/);

  await writeFile(at('keys.json'), JSON.stringify({ global: { a: 'x' }, 'layout:omarchy': { 'super-k': 'mine' } }));
  await mkdir(at('mods/mine'), { recursive: true });
  await writeFile(at('mods/mine/main.js'), 'mine');
  await install(app);
  const keys = JSON.parse(await readFile(at('keys.json'), 'utf8'));
  assert.equal(keys.global.a, 'x');
  assert.equal(keys.global[process.platform === 'darwin' ? 'cmd-ctrl-shift-s' : 'ctrl-alt-shift-s'], 'mod.open:scratch');
  assert.equal(keys['layout:omarchy']['super-k'], 'mine');
  assert.equal(keys['layout:omarchy']['ctrl-shift-p'], 'mod.open:omarchy-palette');
  assert.ok(await stat(at('mods/omarchy-bar/main.js')));

  await writeFile(at('layouts/omarchy.json'), '{"mine":true}');
  await writeFile(at('mods/omarchy-bar/old.js'), 'gone from the repo');
  await writeFile(at('mods/omarchy-bar/gpui-kit.d.ts'), 'Herdr\'s');
  const { stdout } = await install(app);
  assert.match(stdout, /0 files written, 1 removed, 0 keys added, 0 keys removed/);
  assert.equal(await readFile(at('layouts/omarchy.json'), 'utf8'), '{"mine":true}');
  assert.equal(await readFile(at('mods/mine/main.js'), 'utf8'), 'mine');
  assert.ok(await stat(at('mods/omarchy-bar/gpui-kit.d.ts')));

  await install(app, '--layout');
  assert.equal(JSON.parse(await readFile(at('layouts/omarchy.json'), 'utf8')).id, 'root');
});

test('its theme is Omarchy\'s on Omarchy, and Catppuccin anywhere else', async () => {
  const themeIn = async (omarchy) => {
    const home = await mkdtemp(path.join(tmpdir(), 'home-'));
    const app = path.join(home, '.config/herdr-app');
    await mkdir(app, { recursive: true });
    await writeFile(path.join(app, 'keys.json'), '{}');
    if (omarchy) await mkdir(path.join(home, '.local/state/omarchy/current'), { recursive: true });
    const env = { ...process.env, HOME: home, HERDR_APP_HOME: app };
    const layout = async () => JSON.parse(await readFile(path.join(app, 'layouts/omarchy.json'), 'utf8'));
    await promisify(execFile)('node', [script], { env });
    const first = await layout();
    await writeFile(path.join(app, 'layouts/omarchy.json'), JSON.stringify({ ...first, theme: null, background: { image: 'mine' } }));
    await promisify(execFile)('node', [script, '--layout'], { env });
    const again = await layout();
    assert.deepEqual(again.theme, first.theme);
    assert.equal(again.background.image, 'mine');
    for (const name of Object.values(first.theme)) if (!omarchy) assert.ok(await stat(path.join(app, `themes/${name}.json`)) && await stat(path.join(app, `backgrounds/omarchy/${name}`)));
    return first.theme;
  };
  assert.deepEqual(await themeIn(true), { light: 'omarchy', dark: 'omarchy' });
  assert.deepEqual(await themeIn(false), { light: 'catppuccin-latte', dark: 'catppuccin' });
});

test('--check says whether an install would change something, and changes nothing', async () => {
  const app = await mkdtemp(path.join(tmpdir(), 'herdr-app-'));
  const at = (...p) => path.join(app, ...p);
  await writeFile(at('keys.json'), '{}');
  await assert.rejects(install(app, '--check'), { code: 1, stdout: /would have [1-9]\d* files written/ });
  assert.deepEqual(await readdir(app), ['keys.json']);
  assert.equal(await readFile(at('keys.json'), 'utf8'), '{}');
  await install(app);
  await writeFile(at('mods/omarchy-bar/.DS_Store'), 'Finder\'s');
  await install(app, '--check');
  await writeFile(at('mods/omarchy-bar/old.js'), 'gone from the repo');
  await assert.rejects(install(app, '--check'), { code: 1, stdout: /1 removed/ });
  assert.ok(await stat(at('mods/omarchy-bar/old.js')));
});

test('the keys the layout no longer has go, unless they do something else by now; a Mac gets its Cmd keys', async () => {
  const gone = { 'super-c': 'terminal.copy', 'cmd-,': 'mod.open:omarchy-settings', 'alt-1': 'tab.select:1' };
  const keysOn = async (platform) => {
    const app = await mkdtemp(path.join(tmpdir(), 'herdr-app-'));
    const file = path.join(app, 'keys.json');
    await writeFile(file, JSON.stringify({ global: { 'alt-1': 'tab.select:1', 'cmd-shift-s': 'mod.open:scratch', 'ctrl-shift-s': 'mod.open:scratch' }, 'layout:omarchy': { ...gone, 'super-f': 'mine' } }));
    const as = ['--import', `data:text/javascript,Object.defineProperty(process,"platform",{value:"${platform}"})`, script];
    const run = (...args) => promisify(execFile)('node', [...as, ...args], { env: { ...process.env, HERDR_APP_HOME: app } });
    await run();
    await run('--check');
    const keys = JSON.parse(await readFile(file, 'utf8'));
    assert.equal(keys.global['alt-1'], 'tab.select:1', 'only the layout\'s own section');
    const scratch = Object.keys(keys.global).filter((k) => keys.global[k] === 'mod.open:scratch');
    assert.deepEqual(scratch, [platform === 'darwin' ? 'cmd-ctrl-shift-s' : 'ctrl-alt-shift-s'], 'one key, and none of the earlier ones');
    return keys['layout:omarchy'];
  };
  const linux = await keysOn('linux'), mac = await keysOn('darwin');
  for (const keys of [linux, mac]) {
    assert.equal(keys['super-f'], 'mine');
    for (const key of ['super-c', 'alt-1']) assert.ok(!(key in keys), key);
  }
  assert.deepEqual(Object.keys(linux).filter((k) => /^(super|cmd)-/.test(k)), ['super-f']);
  assert.equal(mac['cmd-,'], 'mod.open:omarchy-settings');
  assert.equal(mac['cmd-w'], 'omarchy-close.tab');
});
