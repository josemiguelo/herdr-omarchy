// The Changes panel's Commit and Pop, and Remove worktree, against real repositories.
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { access, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { commandsFor } from '../mods/omarchy-changes/graph/git.js';

const env = { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_SYSTEM: '/dev/null',
  GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' };
const exec = (cmd, args, { cwd } = {}) => new Promise((done) => execFile(cmd, args, { cwd, env }, (e, stdout, stderr) => done({ code: e ? e.code : 0, stdout, stderr })));
const git = async (cwd, ...args) => {
  const r = await exec('git', args, { cwd });
  assert.equal(r.code, 0, `git ${args.join(' ')}: ${r.stderr}`);
  return r.stdout.trim();
};
const load = async (file, name, deps) => {
  const body = (await readFile(new URL(file, import.meta.url), 'utf8')).replace(/^import .*;\n/gm, '').replace(/^export (?!default)/gm, '').replace('export default class', 'return class');
  return Function(...Object.keys(deps), body)(...Object.values(deps));
};
async function repo() {
  const dir = await mkdtemp(path.join(tmpdir(), 'git-safety-'));
  await git(dir, 'init', '-q', '-b', 'main');
  await writeFile(path.join(dir, 'a'), 'a\n');
  await git(dir, 'add', '-A');
  await git(dir, 'commit', '-qm', 'first');
  return dir;
}

let focus;
const element = new Proxy({}, { get: () => () => element });
const Changes = await load('../mods/omarchy-changes/main.js', 'Changes', {
  View: class {}, div: () => element, spaces: () => [{ active: true, folder: focus }], focused: () => ({}), panes: () => [], exec,
  watchFolder: async () => {}, shared: () => null,
});
async function press(root, action, message = '') {
  focus = root;
  const panel = new Changes();
  let spawned;
  const cx = { spawn: (fn) => { spawned = fn(cx); }, notify() {} };
  Object.assign(panel, { root, on: null, context: JSON.stringify({ cwd: root, on: null }), files: [], message, input: { set_value() {} }, refresh() {} });
  action(panel, cx);
  await spawned;
  return panel;
}
const files = (root) => git(root, 'show', '--name-only', '--format=', 'HEAD');

test('Commit takes what is staged, or everything when nothing is', async () => {
  const root = await repo();
  await writeFile(path.join(root, 'staged'), '1');
  await writeFile(path.join(root, 'loose'), '1');
  await git(root, 'add', 'staged');
  assert.equal((await press(root, (p, cx) => p.commit(cx), 'one')).note, null);
  assert.equal(await files(root), 'staged');
  await press(root, (p, cx) => p.commit(cx), 'two');
  assert.equal(await files(root), 'loose');
});

test('Commit refuses during a conflict', async () => {
  const root = await repo();
  await git(root, 'switch', '-qc', 'other');
  await writeFile(path.join(root, 'a'), 'other\n');
  await git(root, 'commit', '-qam', 'other');
  await git(root, 'switch', '-q', 'main');
  await writeFile(path.join(root, 'a'), 'main\n');
  await git(root, 'commit', '-qam', 'main');
  assert.notEqual((await exec('git', ['merge', 'other'], { cwd: root })).code, 0);
  assert.match((await press(root, (p, cx) => p.commit(cx), 'oops')).note, /unresolved conflicts/);
  assert.equal(await git(root, 'log', '-1', '--format=%s'), 'main');
});

test('Pop takes only a stash made on this branch', async () => {
  const root = await repo();
  await writeFile(path.join(root, 'a'), 'mine\n');
  await git(root, 'stash', 'push', '-q');
  await git(root, 'switch', '-qc', 'other');
  assert.match((await press(root, (p, cx) => p.pop(cx))).note, /latest stash is from main/);
  await git(root, 'switch', '-q', 'main');
  assert.equal((await press(root, (p, cx) => p.pop(cx))).note, null);
  assert.equal(await readFile(path.join(root, 'a'), 'utf8'), 'mine\n');
});

const ran = [];
const Worktree = await load('../mods/omarchy-worktree/main.js', 'Worktree', {
  View: class {}, exec, props: () => ({ space: 's' }), spaces: () => [{ id: 's' }], panes: () => [], window: () => ({ platform: 'linux' }), run: (...a) => ran.push(a),
});
async function remove(top, main) {
  ran.length = 0;
  const w = new Worktree();
  Object.assign(w, { on: null, repo: { top, main }, dirty: false, unpushed: [] });
  return w.remove();
}
const there = (p) => access(p).then(() => true, () => false);

test('Remove worktree: git first, then the space; never the default branch or the repo itself', async () => {
  const from = await repo(), bare = path.join(await mkdtemp(path.join(tmpdir(), 'git-safety-')), 'repo');
  await git(from, 'clone', '-q', '--bare', from, bare);
  const main = path.join(bare, 'w/main'), feat = path.join(bare, 'w/feat');
  await git(bare, 'worktree', 'add', '-q', main, 'main');
  await git(bare, 'worktree', 'add', '-q', '-b', 'feat', feat, 'main');

  assert.match(await remove(main, bare), /default branch/);
  assert.match(await remove(from, from), /own checkout/);
  await git(bare, 'worktree', 'lock', feat);
  assert.match(await remove(feat, bare), /locked/);
  assert.deepEqual(ran, [], 'the space stays while git refuses');
  assert.ok(await there(main) && await there(feat));

  await git(bare, 'worktree', 'unlock', feat);
  assert.equal(await remove(feat, bare), '');
  assert.deepEqual(ran, [['space.close', { id: 's', confirmed: true }]]);
  assert.ok(!(await there(feat)));
});

test('a branch name git would push with force is refused', () => {
  const ctx = { remotes: ['origin'], branches: ['+main'], current: 'main' };
  assert.throws(() => commandsFor({ type: 'push', name: '+main' }, { remote: 'origin' }, ctx));
});
