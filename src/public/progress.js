/* ----- the sides, whose turn it is, and the time left ----- */
const PUBLIC_SIDES = [
  { name: 'LLM alone, answer only', way: 'answer' },
  { name: 'LLM alone, step by step', way: 'steps' },
  { name: 'Map, our puzzles only', way: 'map', school: 'own' },
  { name: 'Map, public ones too', way: 'map', school: 'wide' }
];
const schoolOf = side => (side.school === 'wide' ? WIDE_SCHOOL : OWN_SCHOOL);
const practiceIn = (job, side) => (side.way === 'map' ? job.passes * schoolOf(side).length : 0);
const testsIn = job => job.each * PUBLIC.kinds.length;
const mapsIn = (job, side) => (side.way === 'map' ? job.maps : 1);
const endedIn = (job, i, m) => m.first.length >= practiceIn(job, job.sides[i]) && m.test.length >= testsIn(job);
/* What comes next: { side, map, part, at }, or null when all is done. First the LLM alone, both ways, and then the maps
   in pairs with the same number. A time limit stops new pairs from starting, never one that has begun. */
function nextPublic(runs, job) {
  const place = (i, map) => {
    const m = runs[i].maps[map];
    if (m && endedIn(job, i, m)) return null;
    const did = m?.first.length ?? 0;
    return did < practiceIn(job, job.sides[i])
      ? { side: i, map, part: 'first', at: did }
      : { side: i, map, part: 'test', at: m?.test.length ?? 0 };
  };
  for (let map = 0; map < job.maps; map++) {
    const begun = runs.some((r, i) => job.sides[i].way === 'map' && r.maps[map]);
    if (map && !begun && job.hours && job.spent >= job.hours * 3600) return null;
    for (const [i, side] of job.sides.entries()) {
      const next = map < mapsIn(job, side) && place(i, map);
      if (next) return next;
    }
  }
  return null;
}
/* Seconds a puzzle: as measured in this job, starting from a guess in requests. The guesses are from the small trial in
   experiments/public-puzzles. A reply that works step by step is about as long as three usual ones, and maps after the
   first ask a part of what was asked before. */
const PUBLIC_USUAL = { answer: 0.5, steps: 3, own: 0.15, wide: 1.4, test: 2.8 };
const LATER = 0.7;
const cellOf = (side, part) => (side.way !== 'map' ? side.way : part === 'test' ? 'test' : side.school);
function timePublic(job, at, took) {
  const cell = ((job.cells ??= {})[cellOf(job.sides[at.side], at.part)] ??= [0, 0]);
  cell[0] += took;
  cell[1]++;
}
/* Returns { left, loose } in seconds, as secondsLeft does for a comparison. */
function publicLeft(runs, job, { request, rest }) {
  const KEEP = 15;
  const cost = (side, part) => {
    const cell = cellOf(side, part);
    const [took, n] = job.cells?.[cell] ?? [0, 0];
    return (took + KEEP * (rest + request * PUBLIC_USUAL[cell])) / (n + KEEP);
  };
  let left = 0;
  for (let map = 0; map < job.maps; map++) {
    const begun = runs.some((r, i) => job.sides[i].way === 'map' && r.maps[map]);
    if (map && !begun && job.hours && job.spent + left >= job.hours * 3600) break;
    for (const [i, side] of job.sides.entries()) {
      if (map >= mapsIn(job, side)) continue;
      const m = runs[i].maps[map];
      const by = map ? LATER : 1;
      left += by * Math.max(0, practiceIn(job, side) - (m?.first.length ?? 0)) * cost(side, 'first');
      left += by * Math.max(0, testsIn(job) - (m?.test.length ?? 0)) * cost(side, 'test');
    }
  }
  return { left, loose: left * offBy(job.spent / (job.spent + left || 1)) };
}
