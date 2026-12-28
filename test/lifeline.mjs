// Lifeline: the map thinks alone and a model is asked only where it is stuck. A stand-in writes the sentences. node
// test/lifeline.mjs
import assert from 'node:assert/strict';
import { read } from '../parts.mjs';

const load = () =>
  new Function(
    read('src/engine.js') +
      '\nreturn { SET, MEM, T, OLD, HARDER, HELD, PRACTICE, newMap, saveMap, loadMap, runPass, solve, solveSteps, later, isRight, shuffled, chance, hash, lower };'
  )();
const E = load();
const { MEM } = E;
const J = JSON.stringify;
/* Writes what the table would for lines that are in the thread, and gets a share of them wrong, always the same ones. */
export const standIn =
  (E, wrong) =>
  (t, th, avoid = []) => {
    const { MEM } = E;
    const lines = MEM.seenLines(th.lines);
    const said = new Set(th.lines.map(l => E.lower(l.sentence)));
    let best = null;
    let news = -1;
    for (const x of MEM.examplesFrom(th.puzzle))
      if (x.t === t.id) {
        const at = x.from.map(f => lines.find(l => l.kind === f.kind && l.text === f.text));
        if (at.some(l => !l) || said.has(E.lower(MEM.put(t.text, x.by)))) continue;
        const n = Math.max(...at.map(l => l.n));
        if (n > news) {
          news = n;
          best = x.by;
        }
      }
    if (!best) return null;
    const by = { ...best };
    const names = Object.keys(by);
    const key = th.puzzle.id + t.id + J(best) + (avoid.length || ''); // told to avoid a reply, it draws again
    if (E.chance(E.hash(key), 41) < wrong) {
      const pool = th.puzzle.story.flatMap(([s]) => E.lower(s).replace(/[.,]/g, '').split(' '));
      by[names[Math.floor(E.chance(E.hash(key), 43) * names.length)]] =
        pool[Math.floor(E.chance(E.hash(key), 47) * pool.length)];
    }
    return {
      fillers: names.map(b => ({
        blank: b,
        words: by[b],
        line: lines.filter(l => MEM.within(MEM.low(by[b]), l.text)).pop()?.n ?? null
      })),
      sentence: MEM.put(t.text, by).replace(/^./, c => c.toUpperCase())
    };
  };
const share = l => l.filter(E.isRight).length / l.length;
const calls = l => l.reduce((n, th) => n + th.asks.length, 0) / l.length;

if (process.argv[1].endsWith('lifeline.mjs')) {
  /* Off to start: a map saves no memory, and nobody is asked. */
  const plain = E.newMap(3);
  E.runPass(plain, E.OLD);
  assert.ok(!E.saveMap(plain).includes('"memory"'), 'a map without a memory saves none');

  E.SET.fill = 'memory';
  /* The memory never reads the table of the puzzle it thinks about. */
  const knows = E.newMap(7);
  MEM.teach(MEM.memoryOf(knows), E.PRACTICE.flatMap(MEM.examplesFrom));
  const p = E.HARDER[20];
  const blind = { ...p, id: p.id + '-blind' };
  Object.defineProperty(blind, 'table', {
    get() {
      throw new Error('the memory read the table');
    }
  });
  E.solve(knows, blind, { learning: false });

  const teacher = standIn(E, 0);
  const help = { help: true, teacher };
  const map = E.newMap(5);
  const seen = [];
  for (let i = 0; i < 5; i++) E.runPass(map, E.OLD, help);
  const kinds = ['carry', 'gifts', 'giver', 'most', 'next', 'kinds'];
  const hard = E.HARDER.filter(q => kinds.includes(q.family));
  const rounds = [];
  for (let i = 0; i < 4; i++) rounds.push(E.runPass(map, hard, { ...help, watch: w => seen.push(w) }));
  assert.ok(calls(rounds[3]) < calls(rounds[0]) / 1.5, `calls fall: ${rounds.map(r => calls(r).toFixed(1))}`);
  assert.ok(share(rounds[3]) > share(rounds[0]), 'and more answers are right');

  /* What the page is told. */
  const is = new Set(seen.map(w => w.is));
  for (const x of ['start', 'again', 'chosen', 'asking', 'learned', 'kept'])
    assert.ok(is.has(x), `the page hears "${x}"`);
  seen.forEach((w, i) => {
    if (w.is === 'asking') assert.equal(seen[i - 1].is, 'chosen', 'the step is chosen before anyone is asked');
    if (w.is === 'start' || w.is === 'again') assert.ok(w.thread.lines.length);
  });
  const all = rounds.flat();
  const asked = all.filter(t => t.asks.length);
  assert.ok(asked.some(t => t.asks.some(a => a.learned)));
  for (const t of asked) {
    assert.ok(t.again);
    if (t.tried)
      for (const a of t.asks)
        if (a.wrote && t.lines[a.at - 1]?.sentence === a.wrote) assert.equal(t.lines[a.at - 1].asked, true);
  }
  for (const t of all)
    if (t.first)
      assert.equal(t.again, 'its answer was wrong', 'the first try only counts alone when the answer was given away');

  /* A test stores nothing, and held-back puzzles never teach. */
  const kept = () => J(MEM.pack(map.memory));
  const before = kept();
  const links = J(map.links);
  for (const q of E.HARDER.slice(0, 60)) E.solve(map, q, { ...help, learning: false });
  assert.equal(kept(), before);
  assert.equal(J(map.links), links);
  for (const q of E.HELD('mix').slice(0, 30)) E.solve(map, q, help);
  assert.equal(kept(), before, 'held-back puzzles never teach the memory');

  /* Saved and loaded, or copied the way the queue does, the map thinks the same. Broken parts are left out. */
  const text = E.saveMap(map);
  const back = E.loadMap(text);
  const copy = structuredClone({ ...map, templates: [] });
  assert.equal(E.saveMap(back), text);
  const says = m =>
    E.HARDER.slice(0, 50).map(q => {
      m.puzzlesSeen = 9000;
      return E.solve(m, q, { ...help, learning: false })
        .lines.map(l => l.sentence)
        .join('|');
    });
  const here = says(map);
  assert.deepEqual(says(back), here);
  assert.deepEqual(says(copy), here);
  const bad = JSON.parse(text);
  bad.memory.patterns[0].gaps = ['(a+)+'];
  bad.memory.patterns[1].t = 'constructor';
  bad.memory.examples[0].x = null;
  const mended = E.loadMap(J(bad));
  assert.equal(mended.memory.patterns.size, map.memory.patterns.size - 2);
  assert.equal(mended.memory.examples.size, map.memory.examples.size - 1);

  /* A model that repeats a line that is already there: the line is dropped and never lands under another step. */
  const echo = E.newMap(8);
  const first = th => ({ fillers: [], sentence: th.lines[0].sentence });
  for (const q of hard.slice(0, 20)) {
    const t = E.solve(echo, q, { help: true, teacher: (_, th) => first(th) });
    assert.equal(new Set(t.lines.map(l => l.sentence)).size, t.lines.length);
  }

  /* A map that joined steps in Solo can be carried over: the joined steps sit out. */
  E.SET.fill = 'given';
  const solo = E.newMap(2);
  for (let i = 0; i < 10; i++) E.runPass(solo, E.PRACTICE, { grow: ['merge', 'fade'] });
  assert.ok(
    solo.grown.some(t => t.steps),
    'this map has joined steps'
  );
  E.SET.fill = 'memory';
  for (const t of E.runPass(solo, E.PRACTICE, help)) assert.ok(t.hops.every(h => E.T[h.link.split('>')[1]]));

  /* Notes: the same practice with fewer questions. A reply is used again after a wrong answer, and avoided once it has
     failed often enough. */
  const count = set => {
    Object.assign(E.SET, set);
    const m = E.newMap(5);
    let n = 0;
    for (let i = 0; i < 4; i++)
      for (const t of E.runPass(m, hard, { help: true, teacher: standIn(E, 0.3) }))
        n += t.asks.filter(a => a.requests).length;
    return [n, m];
  };
  const [without] = count({ notes: 'off' });
  const [withNotes, noted] = count({ notes: 'on' });
  assert.ok(withNotes < without * 0.85, `notes save questions: ${withNotes} against ${without}`);
  assert.ok(noted.memory.notes.size > 0);
  const kept2 = E.saveMap(noted);
  const again = E.loadMap(kept2);
  assert.equal(J(MEM.pack(again.memory)), J(MEM.pack(noted.memory)), 'notes are saved with the map');
  for (const q of hard) E.solve(noted, q, { help: true, teacher, learning: false });
  assert.equal(J(MEM.pack(noted.memory).notes), J(MEM.pack(again.memory).notes), 'a test writes no notes');
  const never = E.newMap(6);
  const heard = [];
  const wrongly = (t, th, avoid) => {
    heard.push(avoid.length);
    return standIn(E, 1)(t, th, avoid);
  };
  for (let i = 0; i < 8; i++) E.solve(never, hard[0], { help: true, teacher: wrongly });
  assert.ok(
    heard.some(n => n > 0),
    'a reply that keeps failing is avoided'
  );
  never.puzzlesSeen += E.SET.noteKeep + 1;
  const more = heard.length;
  E.solve(never, hard[0], { help: true, teacher: wrongly });
  assert.ok(heard.length > more && heard.at(-1) === 0, 'and notes fade');
  E.SET.notes = 'off';

  /* A puzzle that keeps going wrong is asked about more, for something else, but not forever, and not in a test. */
  Object.assign(E.SET, { notes: 'on', askWhen: 'stuck', askMore: 'on' });
  const sad = E.newMap(6);
  const whys = [];
  for (let i = 0; i < 40; i++) whys.push(E.solve(sad, hard[0], { help: true, teacher: wrongly }).again);
  const pushed = whys.filter(w => w === 'it keeps getting this one wrong').length;
  assert.equal(whys.slice(0, E.SET.pushAfter).filter(w => w === 'it keeps getting this one wrong').length, 0);
  assert.equal(pushed, E.SET.pushMost);
  assert.deepEqual(E.loadMap(E.saveMap(sad)).memory.pushed, sad.memory.pushed);
  const quiet = J(sad.memory.pushed);
  E.solve(sad, hard[0], { help: true, teacher: wrongly, learning: false });
  assert.equal(J(sad.memory.pushed), quiet);
  Object.assign(E.SET, { notes: 'off', askWhen: 'wrong too', askMore: 'off' });

  /* With SET.idle 'aside' our own lessons that never led to a right answer step aside after a while, not before, and
     nothing is thrown away. A thought that finds no answer without them gets them back, and what then helps stays in
     use. Kept as they are, no lesson steps aside. */
  Object.assign(E.SET, { starter: 'all', idle: 'aside', askWhen: 'stuck' });
  const tidy = E.newMap(8);
  const few = E.OLD.slice(0, 12);
  const ownHelp = { help: true, teacher: () => null };
  const asideOf = m => [...m.memory.patterns.values()].filter(p => p.aside);
  for (let i = 0; i < E.SET.idleAfter - 1; i++) E.runPass(tidy, few, ownHelp);
  assert.equal(asideOf(tidy).length, 0, 'too early');
  const size = tidy.memory.patterns.size;
  for (let i = 0; i < 6; i++) E.runPass(tidy, few, ownHelp);
  const idle = asideOf(tidy);
  assert.ok(
    idle.length > 100 &&
      tidy.memory.patterns.size === size &&
      idle.every(p => !p.trial && !p.x.puzzle && !p.helped?.size)
  );
  const loaded = E.loadMap(E.saveMap(tidy));
  assert.equal(asideOf(loaded).length, idle.length);
  assert.equal(loaded.memory.turns, tidy.memory.turns);
  const strange = E.HARDER.filter(p => !few.some(q => q.family === p.family));
  const tested = strange.map(p => E.solve(loaded, p, { learning: false }));
  assert.ok(
    tested.some(t => t.wide && t.answer !== null),
    'they come back'
  );
  const starts = [];
  const twice = strange.map(p =>
    E.solve(loaded, p, {
      learning: false,
      watch: w => {
        if (w.is === 'start') starts.push(w.thread);
      }
    })
  );
  assert.equal(starts.length, strange.length + twice.filter(t => t.wide).length, 'it starts again once');
  assert.equal(asideOf(loaded).length, idle.length, 'a test changes nothing');
  const whole = E.loadMap(E.saveMap(tidy));
  const off = E.loadMap(E.saveMap(tidy));
  for (const p of asideOf(whole)) delete p.aside;
  E.SET.idle = 'keep';
  for (const p of strange)
    assert.equal(
      E.solve(off, p, { learning: false }).answer,
      E.solve(whole, p, { learning: false }).answer,
      'switched off again, every lesson is in use'
    );
  E.SET.idle = 'aside';
  E.runPass(tidy, strange, ownHelp);
  assert.ok(asideOf(tidy).length < idle.length, 'what helps is in use again');
  Object.assign(E.SET, { starter: 'easy', idle: 'keep', askWhen: 'wrong too' });

  /* With the worked examples of every practice puzzle there is almost nothing left to ask, and none of them is held
     back. */
  E.SET.starter = 'all';
  E.SET.askWhen = 'stuck';
  const wise = E.newMap(5);
  const first1 = E.runPass(wise, E.PRACTICE, { help: true, teacher: standIn(E, 0.3) });
  assert.ok(calls(first1) < 0.1, `${calls(first1)} questions a puzzle`);
  assert.ok(first1.every(t => t.again !== 'its answer was wrong'));
  Object.assign(E.SET, { starter: 'easy', askWhen: 'wrong too' });

  /* With SET.kin two words become one concept once two puzzles used them as the link between two facts. A lesson about
     wolves then holds for sheep, facts with no link are not joined, a link seen once stays as it was said, and all of
     it is saved with the map. */
  const lines = l => l.map((sentence, i) => ({ n: i + 1, kind: 'fact', sentence }));
  const told = (n, text) => ({ n, kind: 'fact', text });
  const lesson = (a, b, who, what) => ({
    t: 'follows',
    label: 'f',
    by: { 'fact 1': a, 'fact 2': b, 'new fact': `${who} is afraid of ${what}` },
    from: [told(1, a), told(2, b)],
    ask: '',
    names: new Set([who]),
    true: true
  });
  const offer = (kin, xs, ...l) => {
    E.SET.kin = kin;
    const map = E.newMap(1);
    map.memory = { examples: new Map(), patterns: new Map(), taught: 0 };
    xs.forEach(x => E.MEM.teach(map.memory, [x]));
    const back = E.loadMap(E.saveMap(map)).memory;
    assert.equal(J(E.MEM.pack(back)), J(E.MEM.pack(map.memory)));
    const c = E.MEM.recall(back, E.T.follows, {
      puzzle: { id: 'k', ask: 'What is jessica afraid of?', story: l.map(s => [s, 'fact']), table: [] },
      lines: lines(l)
    });
    const joined = kin === 'on' ? [...E.MEM.unified(back).pairs] : [];
    E.SET.kin = 'off';
    return [c?.sentence.replace(/.*follows that /, '') ?? null, joined.join()];
  };
  const one = lesson('wolves are afraid of cats', 'winona is a wolf', 'winona', 'cats');
  const two = lesson('wolves are afraid of mice', 'gertrude is a wolf', 'gertrude', 'mice');
  const luck = lesson('mice are afraid of cats', 'jessica is a sheep', 'jessica', 'cats');
  const sheep = ['Mice are afraid of cats.', 'Sheep are afraid of mice.', 'Jessica is a sheep.'];
  assert.deepEqual(offer('on', [one, two], ...sheep), ['jessica is afraid of mice.', 'wolf|wolves']);
  assert.deepEqual(offer('on', [one], ...sheep), [null, '']);
  assert.deepEqual(offer('off', [one, two], ...sheep), [null, '']);
  assert.deepEqual(offer('on', [one, two, luck], sheep[0], 'Emily is a cat.'), [null, 'wolf|wolves']);
  assert.equal(offer('on', [one, two, luck], ...sheep)[1], 'wolf|wolves');

  /* A real model gets a request it can answer: messages and a grammar. */
  let requests = 0;
  const m = E.newMap(9);
  await E.later(E.solveSteps(m, hard[0], { help: true }), async (messages, grammar) => {
    requests++;
    assert.ok(messages.length > 2 && grammar.startsWith('root ::= '));
    return 'nonsense';
  });
  assert.ok(requests > 0);
  console.log(
    `Lifeline: all checks pass. Calls per puzzle in 4 rounds: ${rounds.map(r => calls(r).toFixed(1)).join(', ')}. Right: ${rounds.map(r => Math.round(share(r) * 100) + '%').join(', ')}.`
  );
}
