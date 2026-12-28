// Puzzles never practised, from the packs' own scripts with another random seed: the older kinds and the thinking kinds.
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'; import { execFileSync } from 'node:child_process'; import { tmpdir } from 'node:os'; import { fresh } from '../self-improving/fresh.mjs';
export function thinking(seed) {
  const dir = tmpdir(), file = `${dir}/thinking-${seed}.json`;
  if (!existsSync(file)) {
    const at = new URL('../../packs/', import.meta.url), part = `${dir}/thinking-${seed}-${process.pid}-${Math.random().toString(36).slice(2)}`; mkdirSync(part); const s = readFileSync(new URL('make-thinking.mjs', at), 'utf8').replace(/from '(\.\.\/[^']+)'/g, (_, p) => `from '${new URL(p, at).href}'`).replace('make(31010', `make(${seed}`).replace('make(32010', `make(${seed + 1}`).replace("new URL('thinking-puzzles-1.json', import.meta.url)", JSON.stringify(part + '/out.json'));
    writeFileSync(part + '/make.mjs', s); execFileSync('node', [part + '/make.mjs'], { stdio: 'ignore' }); renameSync(part + '/out.json', file);
  }
  return JSON.parse(readFileSync(file, 'utf8')).held.map(p => ({ ...p, held: 'story' }));
}
export const never = seed => [...fresh(seed).map(p => ({ ...p, id: p.id + '-' + seed })), ...thinking(seed).map(p => ({ ...p, id: p.id + '-' + seed }))];
