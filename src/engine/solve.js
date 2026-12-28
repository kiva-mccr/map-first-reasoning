/* ===== One puzzle, start to finish =====
   how.back: go back once to the blurriest hop when told the answer is wrong. how.retry: start over once instead, for
   comparison. Both attempts teach the map. how.grow: the map may grow patterns of its own. */
function* settleSteps(map, th, how = {}) {
  // called when a thread is done; returns the thread that counts
  const { learning = true } = how;
  /* No answer without the lessons set aside, so it thinks again with all of them, however the thread was run. */
  if (th.answer === null && !th.wide && MEM.anyAside(map)) {
    th = Object.assign(startThread(th.puzzle), { wide: true, calls: th.calls });
    how.watch?.({ is: 'start', thread: th });
    while (!th.done) yield* hopSteps(map, th, how);
  }
  const first = th;
  if (how.help) {
    th = yield* MEM.helpSteps(map, th, how);
    if (learning) noteTry(map, th.first ?? th, how.helper);
    if (learning) DREAM.solved(map, th);
    map.puzzlesSeen++;
    if (learning && how.coach) yield* COACH.coachSteps(map, th, how);
    return th;
  }
  if (learning) th.learned = learn(map, th, how);
  if ((how.back || how.retry) && !isRight(th)) {
    let next = how.back
      ? yield* backSteps(map, th, how)
      : Object.assign(startThread(th.puzzle), { tried: 1, calls: th.calls });
    if (next) {
      while (!next.done) yield* hopSteps(map, next, how);
      next.first = first;
      if (learning) next.learned = learn(map, next, how);
      th = next;
    }
  }
  if (learning) {
    noteTry(map, first, how.model);
    DREAM.solved(map, th);
  }
  map.puzzlesSeen++;
  if (learning && how.coach) yield* COACH.coachSteps(map, th, how);
  if (learning && how.grow && !how.model && SET.fill !== 'memory') {
    remember(map, th);
    if (map.puzzlesSeen % SET.growEvery === 0) grow(map, how);
  }
  return th;
}
function* solveSteps(map, p, how = {}) {
  const th = startThread(p);
  how.watch?.({ is: 'start', thread: th });
  while (!th.done) yield* hopSteps(map, th, how);
  return yield* settleSteps(map, th, how);
}
const RECENT = 0.4; // how much the latest try counts in a puzzle's recent share
/* practice: for each puzzle, its recent share of right first tries, how often it was tried, and when it was last
   tried. */
function noteTry(map, th, model) {
  const id = th.puzzle.id;
  const right = isRight(th) ? 1 : 0;
  const was = map.practice[id];
  map.practice[id] = was
    ? [was[0] + RECENT * (right - was[0]), was[1] + 1, map.puzzlesSeen]
    : [right, 1, map.puzzlesSeen];
  if (map.lesson) noteLesson(map, th.puzzle, right);
  if (model) map.raisedWith[model] = (map.raisedWith[model] ?? 0) + 1;
}
/* Which puzzle to practise next. "turn" goes through all of them in a shuffled order. "worst" first tries each one
   once, then takes the one with the worst recent record, and the one waiting longest if several tie. One pick in four
   is random, so the map does not get stuck on a puzzle the model cannot do, or forget one it could. "capped" is worst
   first, but a failing puzzle waits 12 puzzles for each time it was tried, up to 48, so that a few of them cannot take
   over. */
const WORST = { any: 0.25, rest: 12, times: 4, failing: 0.5 };
let dealt = null;
function nextPick(map, puzzles, how) {
  const n = map.puzzlesSeen;
  const pass = Math.floor(n / puzzles.length);
  if (dealt?.puzzles !== puzzles || dealt.pass !== pass || dealt.seed !== map.seed)
    dealt = { puzzles, pass, seed: map.seed, list: shuffled(puzzles, map.seed, pass) };
  if (how === 'lessons') {
    const p = lessonPick(map, puzzles);
    if (p) return p;
  }
  if (how !== 'worst' && how !== 'capped') return dealt.list[n % puzzles.length];
  const untried = dealt.list.find(p => !map.practice[p.id]);
  if (untried) return untried;
  if (chance(map.seed, LUCK.worst, n) < WORST.any)
    return puzzles[Math.floor(chance(map.seed, LUCK.worstPick, n) * puzzles.length)];
  const rested =
    how === 'capped'
      ? puzzles.filter(p => {
          const [right, tries, at] = map.practice[p.id];
          return n - at >= (right < WORST.failing ? WORST.rest * Math.min(WORST.times, tries) : 0);
        })
      : [];
  return [...(rested.length ? rested : puzzles)].sort(
    (a, b) => map.practice[a.id][0] - map.practice[b.id][0] || map.practice[a.id][2] - map.practice[b.id][2]
  )[0];
}
/*{{src/lessons.js}}*/
/* ===== With or without a model =====
   Every part above is written once. Where a model has to fill a blank, it pauses and hands over the request. now() is
   for runs that never pause, because the puzzle table fills the blanks. later() asks the model and carries on with what
   it wrote. */
const now = steps => {
  const s = steps.next();
  if (!s.done) throw new Error('A step asked for a model, but none is loaded.');
  return s.value;
};
async function later(steps, model) {
  let s = steps.next();
  while (!s.done) s = steps.next(await model(...s.value));
  return s.value;
}
const hop = (map, th, how) => now(hopSteps(map, th, how));
const settle = (map, th, how) => now(settleSteps(map, th, how));
const solve = (map, p, how) => now(solveSteps(map, p, how));
function runPass(map, puzzles, opts = {}) {
  const pass = Math.floor(map.puzzlesSeen / puzzles.length);
  return (opts.inOrder ? puzzles : shuffled(puzzles, map.seed, pass)).map(p => solve(map, p, opts));
}
