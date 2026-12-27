// Held-back puzzles of the old kinds: the pack's own script with another seed, plus the new wordings and mixes of the earlier trial of suggested steps (old-kinds.js).
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
export function oldKinds(seed) {
  const at = `${tmpdir()}/habits-old-${seed}`, file = at + '/harder-puzzles-1.json';
  if (!existsSync(file)) {
    let s = readFileSync(new URL('../../packs/make.js', import.meta.url), 'utf8'); const swap = (a, b) => { if (s.split(a).length !== 2) throw new Error('Expected once: ' + a); s = s.replace(a, () => b); };
    s = s.replace(/let seed = \d+/, 'let seed = ' + seed);
    swap('/* ---------- write them out ---------- */', readFileSync(new URL('old-kinds.js', import.meta.url), 'utf8'));
    swap('NEW_WORDING = 4', 'NEW_WORDING = 8'); swap("    puzzles.push({ id:", "    if (held === 'wording') w.ask = REPHRASED[family](w)[i % 2];\n    puzzles.push({ id:");
    mkdirSync(at, { recursive: true }); writeFileSync(at + '/make.cjs', s); execFileSync('node', [at + '/make.cjs', at], { stdio: 'ignore' });
  }
  return JSON.parse(readFileSync(file, 'utf8')).puzzles.filter(p => p.held);
}
