// Replays saved queues puzzle by puzzle and measures how far the page's time left was from what was really left.
// node experiments/time-left/replay.mjs file.jsonl ...   Each file is judged with only what the files before it could teach.
// Files that follow each other ran in one browser, so later jobs find earlier answers saved. Write reset between two files if everything was cleared there, or the next file is from another computer.
import { Q, queueFrom, step } from './saved.mjs';
import { table } from './make-past.mjs';

function replay(queue, taught, faster, check) {
  const all = queue.map(q => ({ ...q, job: { ...q.job, asks: undefined, pace: undefined, spent: 0 }, events: q.events.map(e => ({ ...e, took: e.took - e.seconds + e.seconds / faster, seconds: e.seconds / faster })), runs: q.job.sides.map(() => ({ maps: [] })) }));
  const total = all.reduce((n, q) => n + q.events.reduce((k, e) => k + e.took, 0), 0), speed = check ? [{ model: 'Qwen3-1.7B', asked: [4.3 / faster * 30, 30], rest: [0, 0] }] : [], notes = []; let gone = 0, shown = null, words = 0, was = '';
  let rows = taught, known = new Map(); const first = (q, k) => (i, map, part) => { const key = `${k}|${i}|${map}|${part}`; if (!known.has(key)) known.set(key, Q.expected(q.job, q.size, i, map, part, rows)); return known.get(key); };
  const left = (q, k) => Q.secondsLeft(q.runs, q.job, q.size, q.job.spent, Q.costsIn(q.job, q.size, q.runs, Q.secondsIn(q.job, Q.paceOf(q.job, q.runs), [...speed, ...all.filter(o => o !== q).map(o => Q.paceOf(o.job, o.runs))]), first(q, k)));
  all.forEach((q, k) => {
    let wait = all.slice(k + 1).map((o, n) => left(o, k + 1 + n)); q.events.forEach((e, n) => {
      if (e.asked || n % 10 === 0) { if (n % 50 === 0) wait = all.slice(k + 1).map((o, m) => left(o, k + 1 + m)); const now = Q.together([left(q, k), ...wait]); shown = Q.steady(shown, now, gone); notes.push([gone, shown.left, shown.late]); }
      step(q, q.runs, e); q.job.spent += e.took; gone += e.took;
    });
    rows = [...Q.rowsOf(q.job), ...rows]; known = new Map();
  });
  /* Each moment counts by how long it was on show. The last two minutes are left out. */
  let off = 0, by = 0, held = 0; notes.forEach(([at, guess, late], n) => { const real = total - at, w = (notes[n + 1]?.[0] ?? total) - at; if (real < 120) return; off += w * Math.abs(Math.log(Math.max(guess, 1) / real)); by += w; if (late >= real) held += w; });
  const at = f => { const n = notes.find(x => x[0] >= f * total); return `${(n[1] / 3600).toFixed(1)} of ${((total - n[0]) / 3600).toFixed(1)}`; };
  return `off by a factor of ${Math.exp(off / by).toFixed(2)}, done by the “likely by” time ${Math.round(held / by * 100)}% of the time. Hours guessed and real, at the start, a quarter, half and three quarters: ${[0, .25, .5, .75].map(at).join(', ')}`;
}
let kept = []; const before = [], rowsNow = () => table(before).flatMap(({ set, how, later, parts }) => Object.entries(parts).map(([part, [asked, of]]) => ({ set, how, part: isNaN(part) ? part : +part, map: later ? 1 : 0, asked, of })));
for (const f of process.argv.slice(2)) {
  if (f === 'reset') { kept = []; continue; }
  const queue = await queueFrom(f); if (!kept.length) queue[0].cleared = true; console.log(f.split('/').at(-1)); const taught = [...kept, ...rowsNow()];
  for (const [name, faster, check] of [['as it was', 1, false], ['3.3 times faster', 3.3, false], ['3.3 times faster, after a speed check', 3.3, true]]) console.log(`  ${name}: ${replay(queue, taught, faster, check)}`);
  before.push(...queue); table(before); kept = [...kept, ...queue.flatMap(q => Q.rowsOf(q.job))];
}
