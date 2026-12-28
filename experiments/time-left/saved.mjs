// Reads files that “Save everything” made while a queue ran, and gives each job back as the page saw it: the job, and one event a puzzle.
import { createReadStream } from 'node:fs';
import { createInterface } from 'node:readline';
import { read } from '../../parts.mjs';
export const Q = new Function(read('src/plan.js') + '\nreturn { sizeOf, nextIn, doneIn, partOf, timeIt, paceOf, secondsIn, rowsOf, past0, expected, costsIn, secondsLeft, together, steady, jobParts };')();

export async function queueFrom(file) {
  const jobs = [], rows = new Map();
  for await (const line of createInterface({ input: createReadStream(file) })) {
    const x = JSON.parse(line); if (x.type === 'job' && x.kind === 'compare') jobs.push(x); if (x.type !== 'puzzle' || !x.at || !x.job) continue;
    if (!rows.has(x.job)) rows.set(x.job, []); rows.get(x.job).push({ at: Date.parse(x.at), side: x.side, map: x.map, seconds: x.seconds, asked: x.asked ?? 0 });
  }
  return jobs.filter(j => rows.has(j.id)).map(j => {
    /* The last job may have been stopped halfway. Then only its whole maps count. */
    const all = j.sides[0].maps[0], n = all.test.length, whole = Math.min(...j.sides.map(s => s.maps.filter(m => m.fresh.length === all.fresh.length).length)), job = { id: j.id, ask: j.ask, model: j.model, puzzles: j.puzzles, passes: all.first.length / n, maps: j.state === 'done' ? j.maps ?? whole : whole, hours: j.hours ?? null, sides: j.sides.map(s => ({ name: s.name, settings: s.settings })) }, size = Q.sizeOf(job, n, all.fresh.length);
    let last = null; const events = rows.get(j.id).sort((a, b) => a.at - b.at).filter(r => r.map <= whole).map(r => { const took = last === null ? r.seconds : Math.max(r.seconds, (r.at - last) / 1000); last = r.at; return { i: job.sides.findIndex(s => s.name === r.side), took, seconds: r.asked ? r.seconds : 0, asked: r.asked }; });
    return { job, size, events };
  });
}
/* Lets one puzzle happen, as the page does. */
export function step({ job, size }, runs, { i, took, seconds, asked }) {
  const at = Q.nextIn(runs[i], job, size); if (at.part === 'first' && !at.at) runs[i].maps.push({ first: '', test: '', fresh: '', asked: 0, seconds: 0 });
  const m = runs[i].maps[at.map]; m[at.part] += '1'; m.asked += asked; m.seconds += seconds; Q.timeIt(job, i, at.map, Q.partOf(at, size), { took, asked, seconds });
}
