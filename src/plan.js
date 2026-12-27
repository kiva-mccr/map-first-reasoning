/* ===== Plans for the queue =====
   A plan is plain data, never code: { "plan": "thought-map", "replace": true or false, "jobs": [...] }. A job asks one question and
   runs two or three sides that differ in their switches, on maps with the same numbers, so the sides meet the same luck and the
   same order of puzzles. Every map practises, then takes a test with learning off: the puzzles it practised, then new ones.
   Nothing in here touches the page, so test/queue.mjs can check it. */
const MOST = { jobs: 20, sides: 3, maps: 24, passes: 30, hours: 48 };
/* Turns pasted text into jobs, or throws an error that says in plain words what is wrong.
   rules is { models: [ids], sets: [names], menus: { switch: [values] }, tableOnly: [switches], modelOnly: [switches], modelSets: [sets that need a model], fill(model, base) -> all switches }. */
function readPlan(text, rules) {
  const from = text.indexOf('{'), to = text.lastIndexOf('}'), bad = why => { throw new Error(`Nothing was added. ${why}`); }; let plan;
  try { plan = JSON.parse(text.slice(from, to + 1)); } catch { bad('That is not a whole plan. Copy it again, from the first { to the last }.'); }
  if (plan?.plan !== 'thought-map' || !Array.isArray(plan.jobs) || !plan.jobs.length) bad('That is not a plan for this page.');
  if (plan.jobs.length > MOST.jobs) bad(`A plan can hold ${MOST.jobs} jobs at most.`);
  const jobs = plan.jobs.map((j, i) => {
    const no = why => bad(`Job ${i + 1}: ${why}`), words = (x, what) => typeof x === 'string' && x.trim() && x.length <= 90 ? x.trim() : no(`${what} is missing or too long.`);
    const whole = (x, usual, most, what) => x === undefined ? usual : Number.isInteger(x) && x >= 1 && x <= most ? x : no(`${what} must be a whole number from 1 to ${most}.`);
    if (!j || typeof j !== 'object') no('it is empty.');
    const ask = words(j.ask, 'the question'), model = j.model ?? 'none', kind = j.kind ?? 'compare';
    if (model !== 'none' && !rules.models.includes(model)) no(`this page has no model called “${model}”.`);
    if (kind === 'speed') return model === 'none' ? no('a speed check needs a model.') : { kind, ask, model };
    if (kind !== 'compare') no(`this page cannot do “${kind}”.`);
    const puzzles = j.puzzles ?? (model === 'none' ? 'all' : 'short'); if (!rules.sets.includes(puzzles)) no(`there is no set of puzzles called “${puzzles}”.`);
    if (model === 'none' && rules.modelSets?.includes(puzzles)) no(`the puzzles “${puzzles}” need a model. Without one the blanks come from a table, so new words would test nothing.`);
    if (!Array.isArray(j.sides) || j.sides.length < 2 || j.sides.length > MOST.sides) no(`it needs 2 or ${MOST.sides} sides to compare.`);
    if (j.hours !== undefined && !(j.hours > 0 && j.hours <= MOST.hours)) no(`hours must be between 0 and ${MOST.hours}.`);
    const settings = (set, what) => {
      for (const [k, v] of Object.entries(set ?? {})) {
        if (!Object.hasOwn(rules.menus, k)) no(`${what} uses a switch this page does not have: “${k}”.`);
        if (!rules.menus[k].includes(v)) no(`${what} sets “${k}” to “${v}”, which is not one of its choices.`);
        if (model !== 'none' && rules.tableOnly.includes(k)) no(`“${k}” does nothing with a model.`);
        if (model === 'none' && rules.modelOnly.includes(k)) no(`“${k}” does nothing without a model.`);
      }
      return set ?? {};
    };
    const all = { ...rules.fill(model, j.base ?? 'here') ?? no(`there are no switches saved as “${j.base}”.`), ...settings(j.shared, 'it') };
    const sides = j.sides.map((s, k) => ({ name: words(s?.name, `the name of side ${k + 1}`), settings: { ...all, ...settings(s.set, `side ${k + 1}`) } }));
    for (const { name, settings: s } of sides) if (s.lessons === 'on' && (s.fills !== 'stuck' || s.notes !== 'on' || s.coach === 'off')) no(`“${name}” turns on lessons, which need the coach on, notes on, and a model that only helps when stuck.`);
    for (const { name, settings: s } of sides) if (model !== 'none' && s.fills !== 'stuck' && (s.thinking === 'on' || s.settled === 'on' || s.kin === 'on' || s.idle === 'aside' || s.dream === 'on')) no(`“${name}” turns on a switch for the map’s own thinking, which does nothing when the model fills every blank.`);
    if (new Set(sides.map(s => s.name)).size < sides.length || new Set(sides.map(s => JSON.stringify(s.settings))).size < sides.length) no('two of its sides are the same.');
    return { kind, ask, model, puzzles, maps: whole(j.maps, 3, MOST.maps, 'maps'), passes: whole(j.passes, 3, MOST.passes, 'passes'), hours: j.hours ?? null, sides };
  });
  return { jobs, replace: plan.replace === true };
}

/* ----- where a job stands -----
   A run is what one side has done: { maps: [{ seed, first, end, test, fresh, ... }] }. first, end, test and fresh are strings with a
   1 for right and a 0 for wrong, one letter a puzzle: first tries in practice, after going back, the test, and the new puzzles. */
const sizeOf = (job, n, news) => ({ practice: job.passes * n, test: n, fresh: news, map: job.passes * n + n + news });
/* Model calls a puzzle on the first round of practice and on the latest one, over all maps of a side. rounds holds each map's calls, a round each. */
function callsSay(run, n) {
  const per = []; for (const m of run.maps) (m.rounds ?? []).forEach((c, r) => { const p = per[r] ??= [0, 0]; p[0] += c; p[1] += Math.min(n, m.first.length - r * n); });
  const say = ([c, k]) => (c / k).toFixed(1); return !per.length ? 'Model calls a puzzle: –' : per.length < 2 ? `Model calls a puzzle: ${say(per[0])}` : `Model calls a puzzle: ${say(per[0])} at first, now ${say(per.at(-1))}`;
}
const doneIn = m => m.first.length + m.test.length + m.fresh.length, doneOf = run => run.maps.reduce((n, m) => n + doneIn(m), 0);
/* What a side does next: { map, part, at }, or null when all its maps are finished. */
function nextIn(run, job, size) {
  const last = run.maps.at(-1), fresh = !last || doneIn(last) >= size.map, map = fresh ? run.maps.length : run.maps.length - 1; if (map >= job.maps) return null;
  if (fresh) return { map, part: 'first', at: 0 };
  return last.first.length < size.practice ? { map, part: 'first', at: last.first.length } : last.test.length < size.test ? { map, part: 'test', at: last.test.length } : { map, part: 'fresh', at: last.fresh.length };
}
/* The sides take turns, a puzzle each, so a comparison can be read at any time. A time limit never cuts a map short: it only stops
   another round of maps from starting. Returns the number of the side to go on with, or -1 when the job is done. */
function nextSide(runs, job, size, spent) {
  const did = runs.map(doneOf), least = Math.min(...did); if (least >= job.maps * size.map) return -1;
  if (job.hours && least && did.every(d => d === least) && least % size.map === 0 && spent >= job.hours * 3600) return -1;
  return did.indexOf(least);
}
/* The time left. A puzzle costs very different amounts in different parts of a job: a new map asks the model a lot in its first round and
   hardly at all later, and it asks again when it meets new puzzles. So each side has its own cost for the first round, the second, the
   later ones, the test and the new puzzles. A part starts at a usual cost and moves to what was timed as puzzles come in; how the timed
   parts compare with their usual costs moves the others. job.times holds { part: [seconds, puzzles] } for each side. */
const PARTS = ['one', 'two', 'later', 'test', 'fresh'], costs = (...list) => Object.fromEntries(PARTS.map((p, i) => [p, list[i]]));
/* Seconds a puzzle. With help only when stuck, from the runs on a laptop with Qwen3 1.7B: on the short stories, and on everything with
   a memory that starts with all the examples (big) or fewer. Sides often ask the same thing, and only the first to ask pays for it. */
const USUAL = { table: costs(.01, .01, .01, .01, .01), model: costs(40, 40, 40, 40, 40), few: costs(2.5, .5, .5, .3, 1.5), big: costs(1.5, 1.2, 1, .7, 1.2), many: costs(8, 5, 2, 2, 8) };
const usualIn = (job, size, side) => job.model === 'none' ? USUAL.table : side.settings.fills !== 'stuck' ? USUAL.model : size.test < 60 ? USUAL.few : side.settings.starter === 'all' ? USUAL.big : USUAL.many;
const partOf = (at, size) => at.part === 'first' ? PARTS[Math.min(2, Math.floor(at.at / size.test))] : at.part;
function timeIt(job, i, part, seconds) { const t = ((job.times ??= [])[i] ??= {})[part] ??= [0, 0]; t[0] += seconds; t[1]++; }
/* What a puzzle costs, and the share of that number that is still a guess. */
function costIn(job, size, i, part) {
  const usual = usualIn(job, size, job.sides[i]), times = job.times?.[i] ?? {}, base = 10 * usual.one, [took, meant] = Object.entries(times).reduce(([a, b], [p, [s, n]]) => [a + s, b + n * usual[p]], [base, base]), [s, n] = times[part] ?? [0, 0];
  /* A side that hardly asks in practice may still ask about puzzles it never met, so for those the comparison counts only in part. */
  const pull = part === 'fresh' ? Math.sqrt(took / meant) : took / meant;
  return { cost: (s + 8 * usual[part] * pull) / (n + 8), guess: 8 / (n + 8) };
}
/* How many puzzles a map still has in each part. */
function restOf(map, size) {
  const n = size.test, done = map?.first.length ?? 0;
  return [Math.max(0, n - done), Math.max(0, Math.min(2 * n, size.practice) - Math.max(n, done)), Math.max(0, size.practice - Math.max(2 * n, done)), n - (map?.test.length ?? 0), size.fresh - (map?.fresh.length ?? 0)];
}
/* Returns { left, loose }: the seconds left up to the time limit, in whole rounds of maps, and how far off that may be either way. */
function secondsLeft(runs, job, size, spent, costOf = (i, part) => costIn(job, size, i, part)) {
  const k = PARTS.map(p => job.sides.map((_, i) => costOf(i, p))), begun = Math.max(...runs.map(r => r.maps.length)); let left = 0, guess = 0;
  const add = map => i => restOf(map, size).forEach((c, p) => { const by = c * k[p][i].cost; left += by; guess += by * k[p][i].guess; });
  for (let m = 0; m < begun; m++) runs.forEach((r, i) => add(r.maps[m])(i));
  for (let m = begun; m < job.maps && !(job.hours && (begun || left) && spent + left >= job.hours * 3600); m++) runs.forEach((_, i) => add(null)(i));
  return { left, loose: .1 * left + .4 * guess };
}
/* The three stages of the map being raised now: { name, done, of, left, loose }, counting the side that is furthest behind. */
function stagesOf(runs, job, size, costOf = (i, part) => costIn(job, size, i, part)) {
  const now = Math.min(job.maps, ...runs.map(r => r.maps.length - (r.maps.length && doneIn(r.maps.at(-1)) >= size.map ? 0 : 1)).map(k => Math.max(0, k) + 1)), maps = runs.map(r => r.maps[now - 1]);
  return { map: now, stages: [['Practice', 'first', size.practice, [0, 1, 2]], ['Test on practised puzzles', 'test', size.test, [3]], ['Puzzles it never practised', 'fresh', size.fresh, [4]]].map(([name, part, of, which]) => {
    let left = 0, guess = 0; maps.forEach((m, i) => { const rest = restOf(m, size); for (const p of which) { const { cost, guess: g } = costOf(i, PARTS[p]); left += rest[p] * cost; guess += rest[p] * cost * g; } });
    return { name, part, of, done: Math.min(...maps.map(m => m?.[part].length ?? 0)), left, loose: .1 * left + .4 * guess };
  }) };
}
/* The range on show stays put, and only runs down with the clock, until the best guess leaves it or it could be much narrower. */
function steady(was, { left, loose }, spent) {
  if (was) { const ran = spent - was.spent, lo = was.lo - ran, hi = was.hi - ran; if (left >= lo && left <= hi && hi - lo <= 3 * loose + 60) return { lo, hi, spent }; }
  return { lo: left - loose, hi: left + loose, spent };
}
const clock = s => s < 60 ? 'under a minute' : s < 3600 ? `${Math.round(s / 60)} min` : s < 36000 ? `${Math.floor(Math.round(s / 60) / 60)} h${Math.round(s / 60) % 60 ? ` ${Math.round(s / 60) % 60} min` : ''}` : `${Math.round(s / 3600)} hours`;
/* Whole steps that suit the size, so the words change now and then instead of all the time. */
const stepFor = s => s < 600 ? 60 : s < 3600 ? 300 : s < 18000 ? 900 : 3600, tidy = (s, how = Math.round) => how(s / stepFor(s)) * stepFor(s);
function endsOf({ lo, hi }) { const by = stepFor(hi); return [Math.max(0, Math.floor(lo / by) * by), Math.ceil(hi / by) * by]; }
function rangeSay(range) {
  const [a, b] = endsOf(range); if (range.hi < 60) return 'Under a minute left'; if (!a) return `Under ${clock(b)} left`; if (a === b) return `About ${clock(b)} left`;
  return b < 3600 ? `${a / 60} to ${b / 60} min left` : b >= 36000 && a >= 36000 ? `${a / 3600} to ${b / 3600} hours left` : `${clock(a)} to ${clock(b)} left`;
}

/* ----- what came out ----- */
const shareOf = bits => bits.length ? [...bits].filter(b => b === '1').length / bits.length : 0;
/* The share right around each point of practice, averaged over the maps that got that far. */
function curve(run, length, wide = 24) {
  const out = []; for (let i = 1; i <= length; i++) { const got = run.maps.filter(m => m.first.length >= i).map(m => shareOf(m.first.slice(Math.max(0, i - wide), i))); if (!got.length) break; out.push(got.reduce((a, b) => a + b, 0) / got.length); }
  return out;
}
/* What a side's graph shows: while a job runs, the newest map on its own and the average of the maps before it. Once the job is over, the average of them all. */
function linesOf(run, length, over) {
  const begun = run.maps.filter(m => m.first), alone = !over && begun.length > 1;
  return { map: begun.length, now: curve({ maps: alone ? begun.slice(-1) : begun }, length), before: alone ? curve({ maps: begun.slice(0, -1) }, length) : [] };
}
/* Where a map's test stands: { part, done, of, right }, or null while it practises. The new puzzles come after the test. */
function testOf(m, size) {
  if (!m || m.first.length < size.practice) return null; const part = m.test.length < size.test ? 'test' : 'fresh', got = m[part]; return { part, done: got.length, of: size[part], right: got.length ? shareOf(got) : null };
}
const T95 = [12.71, 4.30, 3.18, 2.78, 2.57, 2.45, 2.36, 2.31, 2.26, 2.23, 2.20, 2.18, 2.16, 2.14, 2.13, 2.12, 2.11, 2.10, 2.09, 2.09, 2.08, 2.07, 2.07];
/* Compares the sides on the maps that all of them have finished. A map's score is the middle of its share right on practised and on
   new puzzles. "clear" means that the 95% range of the difference between the best two sides, map by map, leaves out zero. It needs
   three maps, because two can agree by luck. behind is a third side that the best one clearly beats when the best two are level; both says whether the second one beats it too. */
function compare(runs, size) {
  const maps = Math.min(...runs.map(r => r.maps.filter(m => doneIn(m) >= size.map).length)), mid = list => list.reduce((a, b) => a + b, 0) / list.length;
  if (!maps) return { maps };
  const sides = runs.map((r, i) => { const own = r.maps.slice(0, maps), test = own.map(m => shareOf(m.test)), fresh = own.map(m => shareOf(m.fresh)); return { i, test: mid(test), fresh: mid(fresh), each: own.map((m, k) => (test[k] + fresh[k]) / 2) }; });
  const between = (a, b) => { const gaps = a.each.map((x, k) => x - b.each[k]), gap = mid(gaps), spread = maps > 1 ? T95[maps - 2] * Math.sqrt(gaps.reduce((s, g) => s + (g - gap) ** 2, 0) / (maps - 1) / maps) : null; return { gap, spread, clear: maps >= 3 && gap > 0 && gap - spread > 0 }; };
  const [a, b, last] = [...sides].sort((x, y) => mid(y.each) - mid(x.each)), top = between(a, b);
  const same = runs.every(r => r.maps.slice(0, maps).every((m, k) => ['first', 'test', 'fresh'].every(p => m[p] === runs[0].maps[k][p])));
  return { maps, same, sides: sides.map(({ test, fresh }) => ({ test, fresh })), best: a.i, next: b.i, ...top, behind: last && !top.clear && between(a, last).clear ? last.i : null, both: !!last && between(b, last).clear };
}
/* Which sides to highlight for one kind of puzzle: the best, and all within one puzzle of it. None when that is every side. */
function winners(shares, puzzles) {
  const most = Math.max(...shares), won = shares.flatMap((s, i) => (most - s) * puzzles < 1.5 ? [i] : []);
  return won.length < shares.length ? won : [];
}
function verdictOf(job, c, over) {
  if (!c.maps) return over ? 'It stopped before a map was finished.' : 'The first result comes when the first maps have taken their test.';
  const best = job.sides[c.best].name, n = Math.round(c.gap * 100), points = `${n} ${n === 1 ? 'point' : 'points'}`, maps = `${c.maps} ${c.maps === 1 ? 'map' : 'maps'}`;
  if (c.same) return `${job.sides.length > 2 ? 'All sides' : 'Both sides'} got exactly the same puzzles right over ${maps}, so what differs between them probably never came into play.`;
  if (c.clear) return `“${best}” did better, by about ${points} over ${maps} (likely between ${Math.max(1, Math.round((c.gap - c.spread) * 100))} and ${Math.round((c.gap + c.spread) * 100)}).`;
  if (c.maps < 3) return n < 1 ? `Level after ${maps}. Too early to be sure.` : `“${best}” is ahead by ${points} after ${maps}. Too early to be sure.`;
  if (c.behind !== null) { const next = job.sides[c.next].name, last = job.sides[c.behind].name; return c.both ? `“${best}” and “${next}” both did better than “${last}” over ${maps}. Between those two there is no clear difference.` : `“${best}” did better than “${last}” over ${maps}. “${next}” is too close to both to tell.`; }
  return `No clear difference over ${maps}.` + (n < 1 ? '' : ` “${best}” was ${points} ahead, which could be chance.`);
}
