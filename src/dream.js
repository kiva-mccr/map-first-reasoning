/* ===== Puzzles the map makes up =====
   With SET.dream 'on', after every SET.dreamEvery practice puzzles the map thinks through one it made up, by joining
   two it got right. One right thought ended in a fact ("the ring is in the barn"). In the other puzzle, a line the
   answer rested on has the same shape ("the jar is in the cupboard"). The lines behind the fact take its place, and the
   names are made to match. The question and answer stay the second puzzle's, so the answer is known. Only practice
   puzzles are joined, never held-back ones. A made-up puzzle asks no model, teaches the memory no lessons, and counts
   in no score. The idea is from DreamCoder (Ellis and others, 2020). What it did in the lab:
   experiments/self-improving/dream.md. map.solved: for each puzzle got right, what is needed to join it. map.dreams:
   how many were made up, how many of those it got right, and the puzzle count at the last one. */
const SMALL_WORDS = new Set('is are was were in of at to than has had and or if not says that always every'.split(' '));
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const cap = s => s.replace(/^./, c => c.toUpperCase());
/* The parts of a line that could be something else: "the ring", a name, or a whole happening such as "the cat hides".
   Null if it is no plain fact. */
function shape(sentence) {
  const s = sentence.replace(/[.?!]+$/, '').replace(/^(The|A|An|If|Every)\b/, w => w.toLowerCase());
  const words = s.split(' ');
  if (s.includes(',') || /^(if|every)\b/.test(s)) return null;
  if (!words.some(w => SMALL_WORDS.has(w))) return words.length > 1 ? { frame: '*', parts: [s] } : null;
  const parts = [];
  const frame = s.replace(/\bthe [a-z]+(?: [a-z]+)*?(?= (?:is|in|than|or|not|has)\b|$)|\b[A-Z][a-z]+/g, m => {
    parts.push(m);
    return '*';
  });
  return parts.length ? { frame, parts } : null;
}
const rename = (s, pairs) =>
  cap(
    pairs
      .reduce((r, [a], i) => r.replace(new RegExp(`\\b${esc(a)}\\b`, 'gi'), `#${i}#`), s)
      .replace(/#(\d+)#/g, (_, i) => pairs[i][1])
  );
const thingsIn = s => [
  ...(s.match(/\bthe [a-z]+(?: [a-z]+)?/gi) ?? []).map(lower),
  ...(s.replace(/^(The|If|Every|A|An|Who|Which|What|Where|How) /, '').match(/\b[A-Z][a-z]+/g) ?? [])
];
const FACT = {
  follows: b => b['new fact'],
  carries: b => `${b.thing} is in ${b.place}`,
  stays: b => `${b.thing} is in ${b.place}`,
  ruleout: b => b['what is left'],
  rule: b => b.result,
  because: b => b.cause
};
/* Remembers a right thought: the steps the answer rested on, the story lines behind it, and the fact it came from. */
function solved(map, th) {
  if (
    SET.dream !== 'on' ||
    SET.fill !== 'memory' ||
    !PUZZLE[th.puzzle.id] ||
    th.puzzle.held ||
    !isRight(th) ||
    !MEM.onTopic(th)
  )
    return;
  const at = th.lines.at(-1).fillers[0]?.line;
  const last = th.lines[at - 1];
  const behind = new Set();
  const walk = n => {
    if (!n || behind.has(n)) return;
    behind.add(n);
    const l = th.lines[n - 1];
    [...(l.from ?? []), ...l.fillers.map(f => f.line)].forEach(walk);
  };
  walk(at);
  const lines = [...behind].filter(n => n <= th.puzzle.story.length).sort((a, b) => a - b);
  const steps = [
    ...new Set(
      [...restedOn(th)]
        .map(n => th.lines[n - 1])
        .map(l => l.base ?? l.template)
        .filter(t => t && t !== 'answer')
    )
  ].sort();
  /* A fact with a word that no story line has, such as "wins", is the map's own invention, so nothing is built on it. */
  const told = lines.map(n => th.lines[n - 1].sentence.toLowerCase()).join(' ');
  const made =
    last?.kind === 'fact' &&
    FACT[last.base ?? last.template]?.(Object.fromEntries(last.fillers.map(f => [f.blank, f.words])));
  const fact =
    made &&
    lower(made)
      .split(' ')
      .every(w => w === 'is' || w === 'in' || told.includes(w))
      ? made
      : null;
  (map.solved ??= {})[th.puzzle.id] = { steps, lines, fact };
}
/* One made-up puzzle, or null if nothing fits. */
function madeUp(map) {
  const n = (map.dreams?.made ?? 0) + 1;
  const list = Object.keys(map.solved ?? {});
  if (list.length < 2) return null;
  for (let go = 0; go < 60; go++) {
    const pick = (l, k) => l[Math.floor(chance(map.seed, 77, n, go, k) * l.length)];
    const [p, q] = [pick(list, 1), pick(list, 2)].map(id => PUZZLE[id]);
    const a = map.solved[p.id];
    const b = map.solved[q.id];
    if (p === q || !a.fact || !a.steps.length) continue;
    const steps = [...new Set([...a.steps, ...b.steps])];
    // looking for a cause and following one don't join: the new cause would explain itself
    if (steps.includes('because') && steps.includes('rule')) continue;
    const f = shape(a.fact);
    if (!f) continue;
    const at = pick(
      b.lines.filter(i => {
        const [s, kind] = q.story[i - 1];
        const g = kind === 'fact' && shape(s);
        return g && g.frame === f.frame && g.parts.length === f.parts.length;
      }),
      3
    );
    if (!at) continue;
    const pairs = shape(q.story[at - 1][0])
      .parts.map((x, i) => [x, f.parts[i]])
      .filter(([x, y]) => lower(x) !== lower(y));
    const lines = a.lines.map(i => p.story[i - 1]);
    const others = q.story.map(([s, kind]) => [rename(s, pairs), kind]);
    /* The two may share nothing before the join, or they would mix in ways nobody checked. */
    const inA = lines.flatMap(([s]) => thingsIn(s));
    if (
      [q.ask, ...q.story.map(l => l[0])]
        .flatMap(thingsIn)
        .some(w => inA.some(v => v === w || v.startsWith(w + ' ') || w.startsWith(v + ' ')))
    )
      continue;
    const story = [...others.slice(0, at - 1), ...lines, ...others.slice(at)];
    if (new Set(story.map(l => l[0])).size < story.length) continue;
    const answer = rename(q.answer, pairs);
    return {
      id: 'dream-' + n,
      family: 'dream',
      held: false,
      story,
      ask: rename(q.ask, pairs),
      answer: /^[a-z]/.test(q.answer) ? answer.replace(/^./, c => c.toLowerCase()) : answer,
      table: [],
      from: [p.id, q.id],
      steps
    };
  }
  return null;
}
const isDue = map =>
  SET.dream === 'on' &&
  SET.fill === 'memory' &&
  map.puzzlesSeen > 0 &&
  map.puzzlesSeen % SET.dreamEvery === 0 &&
  map.dreams?.at !== map.puzzlesSeen &&
  Object.keys(map.solved ?? {}).length >= SET.dreamFrom;
/* Thinks through one made-up puzzle if it is time for one, and learns from it. Returns the thought, or null. */
function* dreamSteps(map, { watch, show } = {}) {
  const p = isDue(map) ? madeUp(map) : null;
  if (!p) return null;
  const how = { watch, show };
  const aside = MEM.anyAside(map);
  let th = startThread(p);
  watch?.({ is: 'start', thread: th });
  while (!th.done) yield* hopSteps(map, th, how);
  if (aside && th.answer === null) {
    th = Object.assign(startThread(p), { wide: true });
    watch?.({ is: 'start', thread: th });
    while (!th.done) yield* hopSteps(map, th, how);
  } // with the lessons that stepped aside, as for any puzzle
  th.learned = learn(map, th, how);
  th.asks = [];
  const d = (map.dreams ??= { made: 0, right: 0, at: 0 });
  d.made++;
  d.right += isRight(th) ? 1 : 0;
  d.at = map.puzzlesSeen;
  return th;
}
/* Reading a saved map: whatever does not fit is left out. */
function openDreams(m, fresh) {
  const whole = l => Array.isArray(l) && l.length < 40 && l.every(n => Number.isInteger(n) && n > 0);
  for (const [id, s] of Object.entries(m.solved || {})) {
    const p = Object.hasOwn(PUZZLE, id) && PUZZLE[id];
    if (
      p &&
      !p.held &&
      Array.isArray(s?.steps) &&
      s.steps.every(t => Object.hasOwn(T, t)) &&
      whole(s.lines) &&
      s.lines.every(n => n <= p.story.length) &&
      (s.fact === null || (typeof s.fact === 'string' && s.fact.length < 200))
    )
      (fresh.solved ??= {})[id] = { steps: s.steps, lines: s.lines, fact: s.fact };
  }
  const d = m.dreams;
  if (d && [d.made, d.right, d.at].every(n => Number.isInteger(n) && n >= 0) && d.right <= d.made)
    fresh.dreams = { made: d.made, right: d.right, at: d.at };
}
