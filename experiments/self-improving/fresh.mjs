// Held-back puzzles nobody has read: the pack's own script, run with another random seed. Only for scoring.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
export function fresh(seed = 9091226) {
  const at = `${tmpdir()}/thought-map-fresh-${seed}`, file = at + '/harder-puzzles-1.json';
  if (!existsSync(file)) {
    const part = `${at}/${process.pid}-${Math.random().toString(36).slice(2)}`; mkdirSync(part, { recursive: true });
    const code = readFileSync(new URL('../../packs/make.js', import.meta.url), 'utf8').replace(/let seed = \d+/, 'let seed = ' + seed); writeFileSync(part + '/make.cjs', code);
    execFileSync('node', [part + '/make.cjs', part], { stdio: 'ignore' }); renameSync(part + '/harder-puzzles-1.json', file);
  }
  return JSON.parse(readFileSync(file, 'utf8')).puzzles.filter(p => p.held);
}
