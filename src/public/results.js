/* ----- what came out ----- */
const middle = list => list.reduce((a, b) => a + b, 0) / list.length;
/* One row a side: { name, maps, of, right, inStory, requests, now }, with shares from 0 to 1 or null. Only whole tests
   count, but until a side has one its row shows the test that is under way, and now says how far it is. inStory counts
   only the kinds whose answer always stands in the story, because the map can say no other. */
function publicRows(runs, job) {
  const tests = publicTests(job.each);
  const story = tests.map(p => PUBLIC.kinds[p.kind].inStory);
  const share = (bits, keep) => {
    const got = [...bits].filter((_, k) => keep(k));
    return got.length ? got.filter(b => b === '1').length / got.length : null;
  };
  return job.sides.map((side, i) => {
    const whole = runs[i].maps.filter(m => endedIn(job, i, m));
    const last = runs[i].maps.at(-1);
    const shown = whole.length ? whole : last?.test ? [last] : [];
    const over = f => (shown.length ? middle(shown.map(f)) : null);
    const run = last && !endedIn(job, i, last) ? last : null;
    const practice = practiceIn(job, side);
    return {
      name: side.name,
      way: side.way,
      maps: whole.length,
      each: whole.map(m => share(m.test, () => true)),
      right: over(m => share(m.test, () => true)),
      inStory: over(m => share(m.test, k => story[k]) ?? 0),
      requests: side.way === 'map' ? over(m => (m.calls?.test ?? 0) / m.test.length) : shown.length ? 1 : null,
      now: !run
        ? null
        : run.first.length < practice
          ? `practising, ${run.first.length} of ${practice}`
          : `in the test, ${run.test.length} of ${tests.length}`
    };
  });
}
/* Whether practice on public puzzles helped, map by map: { gap, spread }, or null before there is a pair. */
function schoolGap(rows) {
  const [own, wide] = rows.slice(-2).map(r => r.each);
  const gaps = own.slice(0, wide.length).map((x, k) => wide[k] - x);
  const n = gaps.length;
  if (!n) return null;
  const gap = middle(gaps);
  const spread = n > 1 ? T95[n - 2] * Math.sqrt(gaps.reduce((s, g) => s + (g - gap) ** 2, 0) / (n - 1) / n) : null;
  return { gap, spread, maps: n };
}
const points = x => `${Math.round(Math.abs(x) * 100)} ${Math.round(Math.abs(x) * 100) === 1 ? 'point' : 'points'}`;
function publicVerdict(runs, job, over) {
  const rows = publicRows(runs, job);
  const whole = rows.filter(r => r.maps);
  const alone = whole.filter(r => r.way !== 'map').sort((a, b) => b.right - a.right)[0];
  const best = whole.filter(r => r.way === 'map').sort((a, b) => b.right - a.right)[0];
  if (!alone || !best)
    return over ? 'It stopped before a map was tested.' : 'The first comparison comes when a map has taken the test.';
  const by = best.right - alone.right;
  /* The margin of the LLM's own share is the least that counts, since each puzzle is right or wrong. */
  const luck = 1.96 * Math.sqrt((2 * alone.right * (1 - alone.right)) / testsIn(job));
  const first =
    Math.abs(by) <= luck
      ? 'The map and the LLM alone are about level.'
      : `${by > 0 ? 'The map' : 'The LLM alone'} is ahead by ${points(by)}.`;
  const school = schoolGap(rows);
  if (!school) return first;
  const { gap, spread, maps } = school;
  const many = `${maps} ${maps === 1 ? 'pair' : 'pairs'} of maps`;
  const change = Math.round(gap * 100)
    ? `Public practice ${gap > 0 ? 'added' : 'cost'} ${points(gap)} over ${many}`
    : `Public practice changed nothing over ${many}`;
  const sure = maps >= 3 && Math.abs(gap) > spread;
  return `${first} ${change}${sure ? '' : ', which could be chance'}.`;
}
