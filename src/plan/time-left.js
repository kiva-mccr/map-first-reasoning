/* The time left. Nearly all the time goes to new requests to the model, and a request takes about as long whatever the
   setup. So the guess is the requests still to come, times the seconds a request takes on this computer, and the little
   that thinking and saving take for each puzzle. How many requests a puzzle needs depends on the setup, the puzzles and
   the part of the job. It is guessed from past jobs, most of all from those with a similar setup, and then follows what
   the job itself shows. Past jobs are the finished ones in the queue and a table that comes with the page, for a queue
   that is still empty. The replay of real runs behind all this is in experiments/time-left. */
const PAST = /*{{src/past-requests.json}}*/;
/* A part is a round of practice, 0 for the first, or 'test' or 'fresh'. */
const partOf = (at, size) => (at.part === 'first' ? Math.floor(at.at / size.test) : at.part);
const slotOf = part => (typeof part === 'number' ? Math.min(2, part) : part);
const jobParts = (job, size) => [
  ...Array.from({ length: job.passes }, (_, k) => [k, size.test]),
  ['test', size.test],
  ['fresh', size.fresh]
];
const doneAt = (map, part, size) =>
  !map
    ? 0
    : typeof part === 'number'
      ? Math.max(0, Math.min(size.test, map.first.length - part * size.test))
      : map[part].length;
/* Requests a puzzle when nothing is known: rounds one, two and later, the test, the new puzzles. */
const USUAL = {
  every: [9, 9, 9, 9, 9],
  few: [0.6, 0.12, 0.12, 0.07, 0.35],
  big: [0.35, 0.28, 0.23, 0.16, 0.28],
  many: [1.9, 1.2, 0.5, 0.5, 1.9]
};
const SLOTS = [0, 1, 2, 'test', 'fresh'];
const usualIn = (size, how, part) =>
  USUAL[how.fills !== 'stuck' ? 'every' : size.test < 60 ? 'few' : how.starter === 'all' ? 'big' : 'many'][
    SLOTS.indexOf(slotOf(part))
  ];
/* Seconds a request on the laptop that the past jobs ran on. In models.json the first two were measured, the others are
   guessed from the size of the model. */
const REQUEST = Object.fromEntries(/*{{src/models.json}}*/.map(m => [m.id, m.seconds]));
const REQUEST_ELSE = 4.3; // for a model that is not in the list
const SAVING = 0.065; // seconds of thinking and saving a puzzle, with a model
const TABLE = 0.01; // and without one
/* Writes down one puzzle, or several of the table's: how many requests it made and what they took, and what the rest
   took. */
function timeIt(job, i, map, part, { took, asked = 0, seconds = 0 }) {
  const cell = ((((job.asks ??= [])[i] ??= [])[map] ??= {})[part] ??= [0, 0]);
  cell[0] += asked;
  cell[1]++;
  paceIt(job, { took, asked, seconds });
}
/* The same for the pace alone. */
function paceIt(job, { took, asked, seconds }) {
  const pace = (job.pace ??= { asked: [0, 0], rest: [0, 0] });
  const add = (t, s, n, most) => {
    t[0] += s;
    t[1] += n;
    if (t[1] > most) {
      t[0] *= 0.9;
      t[1] *= 0.9;
    }
  }; // what was long ago fades, because a computer may slow down
  if (asked) add(pace.asked, seconds, asked, 300);
  add(pace.rest, Math.max(0, took - seconds), 1, 3000);
}
/* What a job shows of this computer's pace: { model, asked: [seconds, requests], rest }, or null. A job from an older
   page has only its maps to tell. */
function paceOf(job, runs) {
  if (job.kind === 'speed')
    return job.result
      ? {
          model: job.model,
          asked: [30 * (job.result.use ? job.result.remembering : job.result.today), 30],
          rest: [0, 0]
        }
      : null;
  if (job.pace?.asked[1] >= 10) return { model: job.model, ...job.pace };
  const maps = runs.flatMap(r => r.maps);
  const sum = k => maps.reduce((n, m) => n + (m[k] ?? 0), 0);
  const asked = [sum('seconds'), sum('asked')];
  const rest = job.pace?.rest ?? [0, 0];
  return asked[1] || rest[1] ? { model: job.model, asked, rest } : null;
}
/* Seconds a request and seconds of the rest for a job, from its own pace and from the others', newest last. */
function secondsIn(job, own, others) {
  const table = job.model === 'none';
  const rest0 = table ? TABLE : SAVING;
  const alike = others.filter(p => p && (p.model === 'none') === table);
  const usual = p => REQUEST[p.model] ?? REQUEST_ELSE;
  const asked = alike.findLast(p => p.asked[1] >= 10);
  const rest = alike.findLast(p => p.rest[1] >= 20);
  const mix = ([s, n] = [0, 0], by) => (s + 20 * by) / (n + 20);
  return {
    request: mix(own?.asked, asked ? ((asked.asked[0] / asked.asked[1]) * usual(job)) / usual(asked) : usual(job)),
    rest: mix(own?.rest, rest ? rest.rest[0] / rest.rest[1] : rest0)
  };
}
/* The rows of a job for later guesses: { model, set, passes, how, part, map, asked, of }. */
const rowsOf = job =>
  job.model === 'none'
    ? []
    : (job.asks ?? []).flatMap((maps, i) =>
        (maps ?? []).flatMap((parts, map) =>
          Object.entries(parts ?? {}).map(([part, [asked, of]]) => ({
            model: job.model,
            set: job.puzzles,
            passes: job.passes,
            how: job.sides[i].settings,
            part: isNaN(part) ? part : +part,
            map,
            asked,
            of
          }))
        )
      );
const past0 = () =>
  PAST.flatMap(({ set, how, later, parts }) =>
    Object.entries(parts).map(([part, [asked, of]]) => ({
      set,
      how,
      part: isNaN(part) ? part : +part,
      map: later ? 1 : 0,
      asked,
      of
    }))
  );
/* Some switches change how much is asked a lot, others a little. */
const MUCH = ['fills', 'starter', 'thinking', 'rooms', 'lessons', 'coach'];
const SLIGHT = [
  'hormone',
  'curious',
  'settled',
  'askmore',
  'story',
  'notes',
  'patterns',
  'kin',
  'idle',
  'dream',
  'whole',
  'useboard',
  'chains'
];
const likeness = (a, b) =>
  [
    [MUCH, 0.03],
    [SLIGHT, 0.6]
  ].reduce((w, [list, by]) => list.reduce((n, k) => ((a[k] ?? 'off') === (b[k] ?? 'off') ? n : n * by), w), 1);
/* Requests a puzzle for one side, map and part, before the job has shown anything. An answer is saved the first time,
   so what an earlier job did in just the same way costs next to nothing. */
function expected(job, size, i, map, part, past) {
  const how = job.sides[i].settings;
  const same = h =>
    h.model === job.model &&
    h.set === job.puzzles &&
    h.part === part &&
    h.map === map &&
    (typeof part === 'number' || h.passes === job.passes) &&
    Object.keys(how).every(k => h.how[k] === undefined || h.how[k] === how[k]);
  if (past.some(same)) return 0.01;
  let asked = 6 * usualIn(size, how, part);
  let of = 6;
  for (const h of past) {
    if (slotOf(h.part) !== slotOf(part)) continue;
    const w =
      likeness(how, h.how) *
      (h.set === job.puzzles ? 1 : (h.set === 'short') !== (job.puzzles === 'short') ? 0.01 : 0.3) *
      (h.map > 0 === map > 0 ? 1 : 0.4) *
      (h.part === part ? 1 : 0.3);
    asked += w * h.asked;
    of += w * h.of;
  }
  return asked / of;
}
/* Returns cost(side, map, part): the seconds a puzzle takes there. first(side, map, part) is what expected() says,
   which the page keeps. */
function costsIn(job, size, runs, { request, rest }, first) {
  if (job.model === 'none') return () => rest;
  const KEEP = 30;
  const seen = runs.map((r, i) =>
    r.maps.reduce(
      ([a, b], m, k) => [
        a + (m.asked ?? 0),
        b +
          jobParts(job, size).reduce((n, [part]) => {
            const d = doneAt(m, part, size);
            return d ? n + d * first(i, k, part) : n;
          }, 0)
      ],
      [0, 0]
    )
  );
  const all = seen.reduce(([a, b], [c, d]) => [a + c, b + d], [KEEP, KEEP]);
  return (i, map, part) => {
    const pull = (seen[i][0] + (KEEP * all[0]) / all[1]) / (seen[i][1] + KEEP);
    const [asked, of] = job.asks?.[i]?.[map]?.[part] ?? [0, 0];
    /* A side that hardly asks in practice may still ask about puzzles it never met, so for those the comparison counts
       only in part. */
    return (
      rest +
      (request * (asked + KEEP * first(i, map, part) * (part === 'fresh' ? Math.sqrt(pull) : pull))) / (of + KEEP)
    );
  };
}
/* How far off a guess usually is, as a share of it: a lot for a job that has not begun, little near the end. From the
   replayed runs. */
const offBy = done => Math.max(0.08, 0.55 * (1 - done) ** 0.7);
/* Returns { left, loose }: the seconds left up to the time limit, in whole rounds of maps, and how far off that usually
   is. */
function secondsLeft(runs, job, size, spent, cost) {
  const begun = Math.max(...runs.map(r => r.maps.length));
  const parts = jobParts(job, size);
  let left = 0;
  const add = k =>
    runs.forEach((r, i) => {
      for (const [part, of] of parts) {
        const more = of - doneAt(r.maps[k], part, size);
        if (more > 0) left += more * cost(i, k, part);
      }
    });
  for (
    let k = 0;
    k < job.maps && (k < begun || !(job.hours && (begun || left) && spent + left >= job.hours * 3600));
    k++
  )
    add(k);
  return { left, loose: left * offBy(spent / (spent + left || 1)) };
}
/* Several jobs together. Their misses partly cancel out, but not wholly, because a guess that is off for one is often
   off for the next. */
function together(list) {
  const sum = f => list.reduce((n, e) => n + f(e), 0);
  const loose = sum(e => e.loose);
  return { left: sum(e => e.left), loose: Math.sqrt(0.75 * sum(e => e.loose ** 2) + 0.25 * loose ** 2) };
}
/* The three stages of the map being raised now: { name, done, of, left }, counting the side that is furthest behind. */
function stagesOf(runs, job, size, cost) {
  const now = Math.min(
    job.maps,
    ...runs
      .map(r => r.maps.length - (r.maps.length && doneIn(r.maps.at(-1)) >= size.map ? 0 : 1))
      .map(k => Math.max(0, k) + 1)
  );
  const maps = runs.map(r => r.maps[now - 1]);
  return {
    map: now,
    stages: [
      ['Practice', 'first', size.practice],
      ['Test on practised puzzles', 'test', size.test],
      ['Puzzles it never practised', 'fresh', size.fresh]
    ].map(([name, key, of]) => ({
      name,
      part: key,
      of,
      done: Math.min(...maps.map(m => m?.[key].length ?? 0)),
      left: maps.reduce(
        (n, m, i) =>
          n +
          jobParts(job, size)
            .filter(([p]) => (typeof p === 'number' ? 'first' : p) === key)
            .reduce((s, [p, all]) => {
              const more = all - doneAt(m, p, size);
              return more > 0 ? s + more * cost(i, now - 1, p) : s;
            }, 0),
        0
      )
    }))
  };
}
/* The time on show only runs down with the clock, until the best guess has moved well away from it. late is the time
   that nine runs in ten should make. */
function steady(was, { left, loose }, spent) {
  const late = by => by * Math.exp((1.28 * loose) / (left || 1));
  if (was) {
    const by = was.left - (spent - was.spent);
    if (by > 0 && Math.abs(left - by) <= 0.12 * left + 30) return { left: by, late: late(by), spent };
  }
  return { left, late: late(left), spent };
}
const clock = s =>
  s < 60
    ? 'under a minute'
    : s < 3600
      ? `${Math.round(s / 60)} min`
      : s < 36000
        ? `${Math.floor(Math.round(s / 60) / 60)} h${Math.round(s / 60) % 60 ? ` ${Math.round(s / 60) % 60} min` : ''}`
        : `${Math.round(s / 3600)} hours`;
/* Whole steps that suit the size, so the words change now and then instead of all the time. */
const stepFor = s => (s < 600 ? 60 : s < 3600 ? 300 : s < 18000 ? 900 : 3600);
const tidy = s => Math.round(s / stepFor(s)) * stepFor(s);
const leftSay = s => (tidy(s) < 60 ? 'Under a minute left' : `About ${clock(tidy(s))} left`);
