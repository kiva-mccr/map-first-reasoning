/* ----- what came out ----- */
const shareOf = bits => (bits.length ? [...bits].filter(b => b === '1').length / bits.length : 0);
/* The share right around each point of practice, averaged over the maps that got that far. */
function curve(run, length, wide = 24) {
  const out = [];
  for (let i = 1; i <= length; i++) {
    const got = run.maps.filter(m => m.first.length >= i).map(m => shareOf(m.first.slice(Math.max(0, i - wide), i)));
    if (!got.length) break;
    out.push(got.reduce((a, b) => a + b, 0) / got.length);
  }
  return out;
}
/* What a side's graph shows: while a job runs, the newest map on its own and the average of the maps before it. Once
   the job is over, the average of them all. */
function linesOf(run, length, over) {
  const begun = run.maps.filter(m => m.first);
  const alone = !over && begun.length > 1;
  return {
    map: begun.length,
    now: curve({ maps: alone ? begun.slice(-1) : begun }, length),
    before: alone ? curve({ maps: begun.slice(0, -1) }, length) : []
  };
}
/* Where a map's test stands: { part, done, of, right }, or null while it practises. The new puzzles come after the
   test. */
function testOf(m, size) {
  if (!m || m.first.length < size.practice) return null;
  const part = m.test.length < size.test ? 'test' : 'fresh';
  const got = m[part];
  return { part, done: got.length, of: size[part], right: got.length ? shareOf(got) : null };
}
const T95 = [
  12.71, 4.3, 3.18, 2.78, 2.57, 2.45, 2.36, 2.31, 2.26, 2.23, 2.2, 2.18, 2.16, 2.14, 2.13, 2.12, 2.11, 2.1, 2.09, 2.09,
  2.08, 2.07, 2.07
];
/* Compares the sides on the maps that all of them have finished. A map's score is the middle of its share right on
   practised and on new puzzles. "clear" means that the 95% range of the difference between the best two sides, map by
   map, leaves out zero. It needs three maps, because two can agree by luck. behind is a third side that the best one
   clearly beats when the best two are level; both says whether the second one beats it too. */
function compare(runs, size) {
  const maps = Math.min(...runs.map(r => r.maps.filter(m => doneIn(m) >= size.map).length));
  const mid = list => list.reduce((a, b) => a + b, 0) / list.length;
  if (!maps) return { maps };
  const sides = runs.map((r, i) => {
    const own = r.maps.slice(0, maps);
    const test = own.map(m => shareOf(m.test));
    const fresh = own.map(m => shareOf(m.fresh));
    return { i, test: mid(test), fresh: mid(fresh), each: own.map((m, k) => (test[k] + fresh[k]) / 2) };
  });
  const between = (a, b) => {
    const gaps = a.each.map((x, k) => x - b.each[k]);
    const gap = mid(gaps);
    const spread =
      maps > 1 ? T95[maps - 2] * Math.sqrt(gaps.reduce((s, g) => s + (g - gap) ** 2, 0) / (maps - 1) / maps) : null;
    return { gap, spread, clear: maps >= 3 && gap > 0 && gap - spread > 0 };
  };
  const [a, b, last] = [...sides].sort((x, y) => mid(y.each) - mid(x.each));
  const top = between(a, b);
  const same = runs.every(r =>
    r.maps.slice(0, maps).every((m, k) => ['first', 'test', 'fresh'].every(p => m[p] === runs[0].maps[k][p]))
  );
  return {
    maps,
    same,
    sides: sides.map(({ test, fresh }) => ({ test, fresh })),
    best: a.i,
    next: b.i,
    ...top,
    behind: last && !top.clear && between(a, last).clear ? last.i : null,
    both: !!last && between(b, last).clear
  };
}
/* Which sides to highlight for one kind of puzzle: the best, and all within one puzzle of it. None when that is every
   side. */
function winners(shares, puzzles) {
  const most = Math.max(...shares);
  const won = shares.flatMap((s, i) => ((most - s) * puzzles < 1.5 ? [i] : []));
  return won.length < shares.length ? won : [];
}
function verdictOf(job, c, over) {
  if (!c.maps)
    return over
      ? 'It stopped before a map was finished.'
      : 'The first result comes when the first maps have taken their test.';
  const best = job.sides[c.best].name;
  const n = Math.round(c.gap * 100);
  const points = `${n} ${n === 1 ? 'point' : 'points'}`;
  const maps = `${c.maps} ${c.maps === 1 ? 'map' : 'maps'}`;
  if (c.same)
    return `${job.sides.length > 2 ? 'All sides' : 'Both sides'} got exactly the same puzzles right over ${maps}, so what differs between them probably never came into play.`;
  if (c.clear)
    return `“${best}” did better, by about ${points} over ${maps} (likely between ${Math.max(1, Math.round((c.gap - c.spread) * 100))} and ${Math.round((c.gap + c.spread) * 100)}).`;
  if (c.maps < 3)
    return n < 1
      ? `Level after ${maps}. Too early to be sure.`
      : `“${best}” is ahead by ${points} after ${maps}. Too early to be sure.`;
  if (c.behind !== null) {
    const next = job.sides[c.next].name;
    const last = job.sides[c.behind].name;
    return c.both
      ? `“${best}” and “${next}” both did better than “${last}” over ${maps}. Between those two there is no clear difference.`
      : `“${best}” did better than “${last}” over ${maps}. “${next}” is too close to both to tell.`;
  }
  return `No clear difference over ${maps}.` + (n < 1 ? '' : ` “${best}” was ${points} ahead, which could be chance.`);
}
