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
/* The time left. Nearly all the time goes to new requests to the model, and a request takes about as long whatever the setup. So the guess is
   the requests still to come, times the seconds a request takes on this computer, and the little that thinking and saving take for each puzzle.
   How many requests a puzzle needs depends on the setup, the puzzles and the part of the job. It is guessed from past jobs, most of all from
   those with a similar setup, and then follows what the job itself shows. Past jobs are the finished ones in the queue and a table that comes
   with the page, for a queue that is still empty. The replay of real runs behind all this is in experiments/time-left. */
const PAST = /*{{src/past-requests.json}}*/;
/* A part is a round of practice, 0 for the first, or 'test' or 'fresh'. */
const partOf = (at, size) => at.part === 'first' ? Math.floor(at.at / size.test) : at.part, slotOf = part => typeof part === 'number' ? Math.min(2, part) : part;
const jobParts = (job, size) => [...Array.from({ length: job.passes }, (_, k) => [k, size.test]), ['test', size.test], ['fresh', size.fresh]];
const doneAt = (map, part, size) => !map ? 0 : typeof part === 'number' ? Math.max(0, Math.min(size.test, map.first.length - part * size.test)) : map[part].length;
/* Requests a puzzle when nothing is known: rounds one, two and later, the test, the new puzzles. */
const USUAL = { every: [9, 9, 9, 9, 9], few: [.6, .12, .12, .07, .35], big: [.35, .28, .23, .16, .28], many: [1.9, 1.2, .5, .5, 1.9] }, SLOTS = [0, 1, 2, 'test', 'fresh'];
const usualIn = (size, how, part) => USUAL[how.fills !== 'stuck' ? 'every' : size.test < 60 ? 'few' : how.starter === 'all' ? 'big' : 'many'][SLOTS.indexOf(slotOf(part))];
/* Seconds a request on the laptop that the past jobs ran on. The first two were measured, the others are guessed from the size of the model. */
const REQUEST = { 'Qwen3-0.6B': 1.7, 'Qwen3-1.7B': 4.3, 'Llama-3.2-1B-Instruct': 3, 'Qwen3.5-2B': 6 }, SAVING = .065, TABLE = .01;
/* Writes down one puzzle, or several of the table's: how many requests it made and what they took, and what the rest took. */
function timeIt(job, i, map, part, { took, asked = 0, seconds = 0 }) {
  const cell = (((job.asks ??= [])[i] ??= [])[map] ??= {})[part] ??= [0, 0], pace = job.pace ??= { asked: [0, 0], rest: [0, 0] }; cell[0] += asked; cell[1]++;
  const add = (t, s, n, most) => { t[0] += s; t[1] += n; if (t[1] > most) { t[0] *= .9; t[1] *= .9; } };          // what was long ago fades, because a computer may slow down
  if (asked) add(pace.asked, seconds, asked, 300); add(pace.rest, Math.max(0, took - seconds), 1, 3000);
}
/* What a job shows of this computer's pace: { model, asked: [seconds, requests], rest }, or null. A job from an older page has only its maps to tell. */
function paceOf(job, runs) {
  if (job.kind === 'speed') return job.result ? { model: job.model, asked: [30 * (job.result.use ? job.result.remembering : job.result.today), 30], rest: [0, 0] } : null;
  if (job.pace?.asked[1] >= 10) return { model: job.model, ...job.pace };
  const maps = runs.flatMap(r => r.maps), sum = k => maps.reduce((n, m) => n + (m[k] ?? 0), 0), asked = [sum('seconds'), sum('asked')], rest = job.pace?.rest ?? [0, 0]; return asked[1] || rest[1] ? { model: job.model, asked, rest } : null;
}
/* Seconds a request and seconds of the rest for a job, from its own pace and from the others', newest last. */
function secondsIn(job, own, others) {
  const table = job.model === 'none', rest0 = table ? TABLE : SAVING, alike = others.filter(p => p && (p.model === 'none') === table), usual = p => REQUEST[p.model] ?? REQUEST['Qwen3-1.7B'];
  const asked = alike.findLast(p => p.asked[1] >= 10), rest = alike.findLast(p => p.rest[1] >= 20), mix = ([s, n] = [0, 0], by) => (s + 20 * by) / (n + 20);
  return { request: mix(own?.asked, asked ? asked.asked[0] / asked.asked[1] * usual(job) / usual(asked) : usual(job)), rest: mix(own?.rest, rest ? rest.rest[0] / rest.rest[1] : rest0) };
}
/* The rows of a job for later guesses: { model, set, passes, how, part, map, asked, of }. */
const rowsOf = job => job.model === 'none' ? [] : (job.asks ?? []).flatMap((maps, i) => (maps ?? []).flatMap((parts, map) => Object.entries(parts ?? {}).map(([part, [asked, of]]) => ({ model: job.model, set: job.puzzles, passes: job.passes, how: job.sides[i].settings, part: isNaN(part) ? part : +part, map, asked, of }))));
const past0 = () => PAST.flatMap(({ set, how, later, parts }) => Object.entries(parts).map(([part, [asked, of]]) => ({ set, how, part: isNaN(part) ? part : +part, map: later ? 1 : 0, asked, of })));
/* Some switches change how much is asked a lot, others a little. */
const MUCH = ['fills', 'starter', 'thinking', 'lessons', 'coach'], SLIGHT = ['hormone', 'curious', 'settled', 'askmore', 'story', 'notes', 'patterns', 'kin', 'idle', 'dream'];
const likeness = (a, b) => [[MUCH, .03], [SLIGHT, .6]].reduce((w, [list, by]) => list.reduce((n, k) => (a[k] ?? 'off') === (b[k] ?? 'off') ? n : n * by, w), 1);
/* Requests a puzzle for one side, map and part, before the job has shown anything. An answer is saved the first time, so what an earlier job did in just the same way costs next to nothing. */
function expected(job, size, i, map, part, past) {
  const how = job.sides[i].settings, same = h => h.model === job.model && h.set === job.puzzles && h.part === part && h.map === map && (typeof part === 'number' || h.passes === job.passes) && Object.keys(how).every(k => h.how[k] === undefined || h.how[k] === how[k]);
  if (past.some(same)) return .01; let asked = 6 * usualIn(size, how, part), of = 6;
  for (const h of past) {
    if (slotOf(h.part) !== slotOf(part)) continue;
    const w = likeness(how, h.how) * (h.set === job.puzzles ? 1 : (h.set === 'short') !== (job.puzzles === 'short') ? .01 : .3) * (h.map > 0 === map > 0 ? 1 : .4) * (h.part === part ? 1 : .3); asked += w * h.asked; of += w * h.of;
  }
  return asked / of;
}
/* Returns cost(side, map, part): the seconds a puzzle takes there. first(side, map, part) is what expected() says, which the page keeps. */
function costsIn(job, size, runs, { request, rest }, first) {
  if (job.model === 'none') return () => rest;
  const KEEP = 30, seen = runs.map((r, i) => r.maps.reduce(([a, b], m, k) => [a + (m.asked ?? 0), b + jobParts(job, size).reduce((n, [part]) => { const d = doneAt(m, part, size); return d ? n + d * first(i, k, part) : n; }, 0)], [0, 0])), all = seen.reduce(([a, b], [c, d]) => [a + c, b + d], [KEEP, KEEP]);
  return (i, map, part) => {
    const pull = (seen[i][0] + KEEP * all[0] / all[1]) / (seen[i][1] + KEEP), [asked, of] = job.asks?.[i]?.[map]?.[part] ?? [0, 0];
    /* A side that hardly asks in practice may still ask about puzzles it never met, so for those the comparison counts only in part. */
    return rest + request * (asked + KEEP * first(i, map, part) * (part === 'fresh' ? Math.sqrt(pull) : pull)) / (of + KEEP);
  };
}
/* How far off a guess usually is, as a share of it: a lot for a job that has not begun, little near the end. From the replayed runs. */
const offBy = done => Math.max(.08, .55 * (1 - done) ** .7);
/* Returns { left, loose }: the seconds left up to the time limit, in whole rounds of maps, and how far off that usually is. */
function secondsLeft(runs, job, size, spent, cost) {
  const begun = Math.max(...runs.map(r => r.maps.length)), parts = jobParts(job, size); let left = 0;
  const add = k => runs.forEach((r, i) => { for (const [part, of] of parts) { const more = of - doneAt(r.maps[k], part, size); if (more > 0) left += more * cost(i, k, part); } });
  for (let k = 0; k < job.maps && (k < begun || !(job.hours && (begun || left) && spent + left >= job.hours * 3600)); k++) add(k);
  return { left, loose: left * offBy(spent / (spent + left || 1)) };
}
/* Several jobs together. Their misses partly cancel out, but not wholly, because a guess that is off for one is often off for the next. */
function together(list) {
  const sum = f => list.reduce((n, e) => n + f(e), 0), loose = sum(e => e.loose); return { left: sum(e => e.left), loose: Math.sqrt(.75 * sum(e => e.loose ** 2) + .25 * loose ** 2) };
}
/* The three stages of the map being raised now: { name, done, of, left }, counting the side that is furthest behind. */
function stagesOf(runs, job, size, cost) {
  const now = Math.min(job.maps, ...runs.map(r => r.maps.length - (r.maps.length && doneIn(r.maps.at(-1)) >= size.map ? 0 : 1)).map(k => Math.max(0, k) + 1)), maps = runs.map(r => r.maps[now - 1]);
  return { map: now, stages: [['Practice', 'first', size.practice], ['Test on practised puzzles', 'test', size.test], ['Puzzles it never practised', 'fresh', size.fresh]].map(([name, key, of]) => ({
    name, part: key, of, done: Math.min(...maps.map(m => m?.[key].length ?? 0)),
    left: maps.reduce((n, m, i) => n + jobParts(job, size).filter(([p]) => (typeof p === 'number' ? 'first' : p) === key).reduce((s, [p, all]) => { const more = all - doneAt(m, p, size); return more > 0 ? s + more * cost(i, now - 1, p) : s; }, 0), 0)
  })) };
}
/* The time on show only runs down with the clock, until the best guess has moved well away from it. late is the time that nine runs in ten should make. */
function steady(was, { left, loose }, spent) {
  const late = by => by * Math.exp(1.28 * loose / (left || 1)); if (was) { const by = was.left - (spent - was.spent); if (by > 0 && Math.abs(left - by) <= .12 * left + 30) return { left: by, late: late(by), spent }; }
  return { left, late: late(left), spent };
}
const clock = s => s < 60 ? 'under a minute' : s < 3600 ? `${Math.round(s / 60)} min` : s < 36000 ? `${Math.floor(Math.round(s / 60) / 60)} h${Math.round(s / 60) % 60 ? ` ${Math.round(s / 60) % 60} min` : ''}` : `${Math.round(s / 3600)} hours`;
/* Whole steps that suit the size, so the words change now and then instead of all the time. */
const stepFor = s => s < 600 ? 60 : s < 3600 ? 300 : s < 18000 ? 900 : 3600, tidy = s => Math.round(s / stepFor(s)) * stepFor(s);
const leftSay = s => tidy(s) < 60 ? 'Under a minute left' : `About ${clock(tidy(s))} left`;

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
