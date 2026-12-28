/* How much work each shared test is, for the time left: puzzles thought through, then the maps it needs raised as
   [seed, puzzles]. A raised map is shared, so it is counted only once. */
const seeds = n => Array.from({ length: n }, (_, i) => i + 1);
const whole = n => seeds(n).map(s => [s, SHORT]);
const WORK = {
  baseline: who => [SHORT.length, whole(mapsFor(who))],
  learning: who => [0, whole(mapsFor(who))],
  fresh: who => [FRESH.length * ((who.ask ? 1 : 0) + mapsFor(who)), whole(mapsFor(who))],
  swap: () => [16, whole(1)],
  filler: who => [0, whole(mapsFor(who))],
  reworded: () => [16 + REWORDED.length, whole(1)],
  edit: () => [2 * SHORT.length, whole(1)],
  mapswap: () => [3 * 2 * 16, seeds(3).flatMap(s => ['chaser', 'place'].map(f => [s, only(f)]))]
};
const raisedKey = (seed, puzzles, who) => who.id + '|' + seed + '|' + puzzles.map(p => p.id).join();
function workIn(list, who) {
  const seen = new Set(raised.keys());
  let n = 0;
  for (const t of list)
    if (WORK[t.id]) {
      const [direct, maps] = WORK[t.id](who);
      n += direct;
      for (const [s, puzzles] of maps) {
        const k = raisedKey(s, puzzles, who);
        if (!seen.has(k)) {
          seen.add(k);
          n += PASSES * puzzles.length;
        }
      }
    }
  return n;
}
const TESTS = [...SHARED_TESTS, ...TABLE_TESTS.map(t => ({ ...t, needs: 'table' }))];
/* The rules changed, so maps raised under the old ones no longer count. */
const forgetRaised = () => {
  raised.clear();
  raisedAll = null;
};
