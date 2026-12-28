// Copies the layout to Herdr's folder (~/.config/herdr-app, or $HERDR_APP_HOME). Only files that
// differ are written, so unchanged mods don't reload. In this repo's own mods, files it no longer
// has are removed. Keys are added, never replaced: keys.json's everywhere, and
// keys.macos.json's on a Mac or keys.linux.json's on Linux.
// The keys it no longer has (keys.removed.json) go, unless they do something else by now. The layout file, which Herdr also writes (the
// wallpaper, sizes), is copied the first time only, or with --layout, which keeps the wallpaper.
// --check writes nothing, and exits 1 when an install would.
// Its theme is `omarchy`, which Omarchy makes from the desktop's; anywhere else, Catppuccin.
import { cp, mkdir, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const app = process.env.HERDR_APP_HOME || path.join(homedir(), '.config/herdr-app');
const check = process.argv.includes('--check');
// Herdr's, and Finder's.
const SKIP = new Set(['gpui-kit.d.ts', 'jsconfig.json', '.DS_Store']);

const read = (file) => readFile(file).catch((e) => {
  if (e.code === 'ENOENT') return null;
  throw e;
});
const files = async (dir) => (await readdir(dir, { recursive: true, withFileTypes: true }).catch((e) => {
  if (e.code === 'ENOENT') return [];
  throw e;
})).filter((f) => f.isFile() && !SKIP.has(f.name)).map((f) => path.relative(dir, path.join(f.parentPath, f.name)));

let written = 0, removed = 0;
async function copy(rel) {
  const from = path.join(root, rel), to = path.join(app, rel);
  const old = await read(to);
  if (old && old.equals(await readFile(from))) return;
  written++;
  if (check) return;
  await mkdir(path.dirname(to), { recursive: true });
  await cp(from, to);
}

if ((await read(path.join(app, 'keys.json'))) === null) throw new Error(`no ${app}/keys.json: open Herdr once, it writes it`);
const keysFile = path.join(app, 'keys.json');
const theirs = JSON.parse(await readFile(keysFile, 'utf8'));
const repoKeys = async (name) => Object.entries(JSON.parse(await readFile(path.join(root, name), 'utf8')))
  .flatMap(([section, keys]) => Object.entries(keys).map(([key, action]) => ({ section, key, action })));
const OWN_KEYS = { darwin: 'keys.macos.json', linux: 'keys.linux.json' }[process.platform];
if (!OWN_KEYS) throw new Error(`no keys for ${process.platform}: this installs on Linux and macOS`);
const ours = [...await repoKeys('keys.json'), ...await repoKeys(OWN_KEYS)];

for (const mod of await readdir(path.join(root, 'mods'))) {
  const have = new Set(await files(path.join(root, 'mods', mod)));
  // mod.json first: without it Herdr would place a new mod by itself.
  for (const f of [...have].sort((a, b) => (b === 'mod.json') - (a === 'mod.json'))) await copy(path.join('mods', mod, f));
  for (const f of await files(path.join(app, 'mods', mod))) {
    if (have.has(f)) continue;
    removed++;
    if (!check) await rm(path.join(app, 'mods', mod, f));
  }
}
for (const dir of ['themes', 'backgrounds/omarchy']) for (const f of await files(path.join(root, dir))) await copy(path.join(dir, f));
await copy('layouts/omarchy.svg');

let added = 0, dropped = 0;
for (const { section, key, action } of await repoKeys('keys.removed.json')) {
  if (theirs[section]?.[key] !== action || ours.some((k) => k.section === section && k.key === key)) continue;
  delete theirs[section][key];
  dropped++;
}
for (const { section, key, action } of ours) {
  theirs[section] ??= {};
  if (key in theirs[section]) continue;
  theirs[section][key] = action;
  added++;
}
if (added + dropped && !check) await writeFile(keysFile, `${JSON.stringify(theirs, null, 2)}\n`);

// Last, once the mods it names are there.
const layout = 'layouts/omarchy.json';
const shown = await read(path.join(app, layout));
if (shown === null || process.argv.includes('--layout')) {
  // The same folder omarchy-bar takes the desktop's wallpaper from.
  const omarchy = await stat(path.join(homedir(), '.local/state/omarchy/current')).catch((e) => {
    if (e.code === 'ENOENT') return null;
    throw e;
  });
  const next = JSON.parse(await readFile(path.join(root, layout), 'utf8'));
  if (!omarchy) next.theme = { light: 'catppuccin-latte', dark: 'catppuccin' };
  // The wallpaper it shows stays: it follows the desktop's, or the theme's.
  if (shown !== null) next.background = JSON.parse(shown).background;
  if (shown === null || JSON.stringify(next) !== JSON.stringify(JSON.parse(shown))) {
    written++;
    if (!check) {
      await mkdir(path.dirname(path.join(app, layout)), { recursive: true });
      await writeFile(path.join(app, layout), `${JSON.stringify(next, null, 2)}\n`);
    }
  }
}
console.log(`${app}: ${check ? 'would have ' : ''}${written} files written, ${removed} removed, ${added} keys added, ${dropped} keys removed`);
if (check && written + removed + added + dropped) process.exitCode = 1;
