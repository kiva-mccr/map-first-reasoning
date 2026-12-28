// Makes src/past-requests.json from saved queues, oldest first: node experiments/time-left/make-past.mjs file.jsonl ...
// Write reset before a file from another computer, or from a browser where everything was cleared: no earlier answers were saved there.
// It keeps only counts: for each setup and part, how many requests were made and over how many puzzles.
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { Q, queueFrom, step } from './saved.mjs';

const KEPT = ['fills', 'starter', 'thinking', 'lessons', 'coach', 'hormone', 'curious', 'settled', 'askmore', 'story', 'notes', 'patterns', 'kin', 'idle', 'dream'];
/* A side that did what an earlier one had done found every answer saved. That says nothing about what a setup needs, so it is left out. */
export function table(queues) {
  const all = new Map(); let before = [];
  for (const q of queues) {
    if (q.cleared) before = [];
    const runs = q.job.sides.map(() => ({ maps: [] })); delete q.job.asks; delete q.job.pace; for (const e of q.events) step(q, runs, e);
    const rows = Q.rowsOf(q.job).filter(r => !before.some(b => b.set === r.set && b.part === r.part && b.map === r.map && (typeof r.part === 'number' || b.passes === r.passes) && Object.keys(r.how).every(k => b.how[k] === undefined || b.how[k] === r.how[k])));
    for (const r of rows) {
      const how = Object.fromEntries(KEPT.filter(k => (r.how[k] ?? 'off') !== 'off').map(k => [k, r.how[k]])), later = r.map > 0, key = JSON.stringify([r.set, how, later]); if (!all.has(key)) all.set(key, { set: r.set, how, later, parts: {} });
      const cell = all.get(key).parts[r.part] ??= [0, 0]; cell[0] += r.asked; cell[1] += r.of;
    }
    before.push(...Q.rowsOf(q.job));
  }
  return [...all.values()];
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const queues = []; let cleared = false; for (const f of process.argv.slice(2)) { if (f === 'reset') { cleared = true; continue; } const more = await queueFrom(f); if (cleared && more.length) more[0].cleared = true; cleared = false; queues.push(...more); }
  const rows = table(queues); writeFileSync(new URL('../../src/past-requests.json', import.meta.url), '[\n' + rows.map(r => JSON.stringify(r)).join(',\n') + '\n]\n'); console.log(`${rows.length} rows from ${queues.length} jobs`);
}
