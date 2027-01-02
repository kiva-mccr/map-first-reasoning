// Maps practise, then answer questions they never learn from.
// node trial.mjs <maps> <first seed> <folder with what was read> <out.json> [passes] [blind]
// The folder holds practice.json, two-practice.json and the tests, all from read.mjs. blind: the map sees no signs.
import { readFileSync, writeFileSync } from 'node:fs';
import { isMainThread } from 'node:worker_threads';
import { pool } from '../self-improving/pool.mjs';
import { llm } from '../reading/llm.mjs';
import { factsOf, known, read } from '../thinking/ask.mjs';
import { near, pairsOf } from '../thinking/better.mjs';
import { engine } from './engine.mjs';

const load = f => JSON.parse(readFileSync(f, 'utf8'));
export const asPuzzle = p => ({
  id: p.id,
  family: 'read',
  story: p.read.map(([a, w, b]) => [`${a} is the ${w} of ${b}`, 'fact']),
  ask: p.question,
  answer: p.answer,
  table: [],
  hops: p.hops,
  text: p.text,
  read: p.read,
  again: p.again,
  asked: p.ask,
  requests: p.requests
});
const forJoins = p => ({ facts: near(p.text, p.read), ask: p.ask, answer: p.answer });

export default async function run({ seed, folder, tests, passes, blind, idle, curious, school = 2 }) {
  const E = engine({ idle });
  Object.assign(E.SET, { fill: 'memory', starter: 'all', askWhen: 'stuck', notes: 'on', askMore: 'on', lessons: 'on', unused: 'on', board: 'on', curious });
  const all = E.shuffled([...load(`${folder}/practice.json`), ...load(`${folder}/two-practice.json`)], seed, 1);
  const list = all.map(forJoins);
  const half = [list.filter((_, i) => i % 2), list.filter((_, i) => !(i % 2))].map(l => E.R.practise(l));
  const whole = E.R.practise(list);
  E.READER.pairs = pairsOf(all.map(p => ({ facts: p.read })));
  E.READER.blind = !!blind;
  const map = E.newMap(seed);
  const own = [...E.PRACTICE, ...E.SHORT, ...E.THINKING.puzzles];
  const test = (qs, how = {}) => qs.map(p => E.solve(map, p, { learning: false, ...how }));
  const ownRight = () => test(own).filter(E.isRight).length / own.length;
  for (let i = 0; i < school; i++) for (const p of E.shuffled(own, seed, i)) E.solve(map, p);
  const before = ownRight();
  const puzzles = all.map((p, i) => ({ ...asPuzzle(p), fold: i % 2 })).filter(p => Object.keys(p.again).length);
  const curve = [];
  for (let i = 0; i < passes; i++) {
    let right = 0;
    for (const p of E.shuffled(puzzles, seed, 50 + i)) {
      E.READER.skill = half[p.fold];
      // each pass thinks anew, because what a story looks like depends on the joins
      right += E.isRight(E.solve(map, { ...p }, {}));
    }
    curve.push(right / puzzles.length);
  }
  E.READER.skill = whole;
  const { ask } = llm(2);
  /* In a test, a sentence is only read again once the map wants it. Then the map thinks the same thought again. */
  const thinkTest = async p => {
    for (;;) {
      const from = map.puzzlesSeen;
      E.READER.missing.clear();
      const th = E.solve(map, { ...asPuzzle(p), held: 'story' }, { learning: false });
      if (!E.READER.missing.size) return th;
      map.puzzlesSeen = from;
      for (const s of E.READER.missing) p.again[s] = known(factsOf(await ask(read(s, true, ''), '', 400)), s);
    }
  };
  const out = {};
  for (const name of tests) {
    out[name] = [];
    for (const p of load(`${folder}/${name}.json`)) {
      const th = await thinkTest(p);
      const steps = th.hops.map(h => h.link.split('>')[1]);
      const unsure = th.answer === E.NOT_SURE;
      out[name].push({
        id: p.id,
        hops: p.hops,
        said: th.answer,
        right: E.isRight(th),
        unsure,
        goodUnsure: unsure && E.READER.goodEnd(th),
        rereads: steps.filter(s => s === 'reread').length,
        steps: steps.join(' '),
        ...(seed % 100 === 1 && { thread: th.lines.slice(p.read.length + 1).map(l => l.sentence) })
      });
    }
  }
  const pull = Object.fromEntries(
    Object.entries(map.signs ?? {}).filter(([k]) => /(join|other|clash|reread|tell|unsure)$/.test(k)).map(([k, [w, n]]) => [k, [w, +n.toFixed(1), +(w / n).toFixed(2)]])
  );
  return { seed, before, after: ownRight(), curve, out, pull };
}
export const score = (rs, name) => {
  const l = rs.flatMap(r => r.out[name]);
  const pc = f => ((100 * l.filter(f).length) / l.length).toFixed(1);
  return `${name}: right ${pc(x => x.right)} unsure ${pc(x => x.unsure)} (well so ${pc(x => x.goodUnsure)}) none ${pc(x => x.said === null)} rereads ${(l.reduce((a, x) => a + x.rereads, 0) / l.length).toFixed(2)} two ways ${pc(x => /other/.test(x.steps))}`;
};
if (isMainThread && process.argv[1]?.endsWith('trial.mjs')) {
  const [, , maps, first, folder, out, passes = 3, blind, tests = 'tune,two-tune'] = process.argv;
  const rs = await pool(
    import.meta.url,
    Array.from({ length: +maps }, (_, i) => ({ seed: +first + i, folder, tests: tests.split(','), passes: +passes, blind: blind === 'blind', idle: +(process.env.IDLE ?? 0.05), curious: +(process.env.CURIOUS ?? 0) }))
  );
  writeFileSync(out, JSON.stringify(rs));
  for (const r of rs) console.log(r.seed, 'own puzzles', r.before.toFixed(2), 'to', r.after.toFixed(2), '| practice', r.curve.map(x => x.toFixed(2)).join(' '));
  for (const t of tests.split(',')) console.log(score(rs, t));
}
