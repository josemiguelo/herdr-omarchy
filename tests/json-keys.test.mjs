// JSON.parse keeps the last of two equal keys; Herdr refuses the whole file.
import { execFileSync } from 'node:child_process';
import { test } from 'node:test';

test('no JSON file repeats a key', () => {
  execFileSync('python3', ['-c', `
import json
from pathlib import Path
def once(pairs):
    keys = [k for k, _ in pairs]
    twice = {k for k in keys if keys.count(k) > 1}
    assert not twice, f'{path}: {twice}'
    return dict(pairs)
for path in [*Path('.').glob('keys*.json'), *Path('layouts').glob('*.json'), *Path('mods').rglob('*.json'), *Path('themes').glob('*.json')]:
    json.loads(path.read_text(), object_pairs_hook=once)
`]);
});
