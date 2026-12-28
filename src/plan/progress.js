/* ----- where a job stands -----
   A run is what one side has done: { maps: [{ seed, first, end, test, fresh, ... }] }. first, end, test and fresh are
   strings with a 1 for right and a 0 for wrong, one letter a puzzle: first tries in practice, after going back, the
   test, and the new puzzles. */
const sizeOf = (job, n, news) => ({ practice: job.passes * n, test: n, fresh: news, map: job.passes * n + n + news });
/* Model calls a puzzle on the first round of practice and on the latest one, over all maps of a side. rounds holds each
   map's calls, a round each. */
function callsSay(run, n) {
  const per = [];
  for (const m of run.maps)
    (m.rounds ?? []).forEach((c, r) => {
      const p = (per[r] ??= [0, 0]);
      p[0] += c;
      p[1] += Math.min(n, m.first.length - r * n);
    });
  const say = ([c, k]) => (c / k).toFixed(1);
  return !per.length
    ? 'Model calls a puzzle: –'
    : per.length < 2
      ? `Model calls a puzzle: ${say(per[0])}`
      : `Model calls a puzzle: ${say(per[0])} at first, now ${say(per.at(-1))}`;
}
const doneIn = m => m.first.length + m.test.length + m.fresh.length;
const doneOf = run => run.maps.reduce((n, m) => n + doneIn(m), 0);
/* What a side does next: { map, part, at }, or null when all its maps are finished. */
function nextIn(run, job, size) {
  const last = run.maps.at(-1);
  const fresh = !last || doneIn(last) >= size.map;
  const map = fresh ? run.maps.length : run.maps.length - 1;
  if (map >= job.maps) return null;
  if (fresh) return { map, part: 'first', at: 0 };
  return last.first.length < size.practice
    ? { map, part: 'first', at: last.first.length }
    : last.test.length < size.test
      ? { map, part: 'test', at: last.test.length }
      : { map, part: 'fresh', at: last.fresh.length };
}
/* The sides take turns, a puzzle each, so a comparison can be read at any time. A time limit never cuts a map short: it
   only stops another round of maps from starting. Returns the number of the side to go on with, or -1 when the job is
   done. */
function nextSide(runs, job, size, spent) {
  const did = runs.map(doneOf);
  const least = Math.min(...did);
  if (least >= job.maps * size.map) return -1;
  if (job.hours && least && did.every(d => d === least) && least % size.map === 0 && spent >= job.hours * 3600)
    return -1;
  return did.indexOf(least);
}
