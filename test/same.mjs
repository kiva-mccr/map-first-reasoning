// With the switches of an older version, the engine must do exactly what that version did: node test/same.mjs [1.7|2.1]
// [stored answers of the real model]
// Without stored answers, or where one is missing, 2.1 is compared on made-up fillers. Both engines always get the same
// ones.
import { existsSync, readFileSync } from 'node:fs';
import { read } from '../parts.mjs';

const J = JSON.stringify;
const [, , only, answers] = process.argv;
const load = (code, extra) => new Function(`${code}\n;return { SET, newMap, saveMap, loadMap, ${extra} };`)();
const now = read('src/engine.js');
let fine = true;
const say = (ok, ...words) => {
  fine &&= ok;
  console.log(ok ? 'PASS' : 'FAIL', ...words);
};

if (only !== '2.1') {
  const page = read('releases/thought-map-v1.7.html');
  const start = page.indexOf('const PACK = ');
  const N = load(now, 'PRACTICE, runPass');
  const O = load(page.slice(start, page.indexOf('</script>', start)), 'PRACTICE, runPass');
  N.SET.names = 'keep';
  N.SET.runOut = 'none';
  const bare = m => {
    const { templates, version, practice, raisedWith, settings, ...rest } = m;
    return J(rest);
  };
  const thread = t =>
    J([t.lines.map(l => [l.sentence, l.template, l.fillers]), t.answer, t.hops.map(h => [h.link, h.options])]);
  for (const how of [
    {},
    { slips: 'mixed', repeat: 'check', back: true, grow: ['merge', 'fade'] },
    { fade: 'all', luck: 1 },
    { fade: 'similar', slips: 'stuck', repeat: 'trouble', retry: true, grow: ['specialise', 'split', 'merge', 'fade'] }
  ])
    for (const seed of [3, 8]) {
      const a = N.newMap(seed);
      const b = O.newMap(seed);
      let threads = 0;
      let differ = 0;
      for (let i = 0; i < 4; i++) {
        const y = O.runPass(b, O.PRACTICE, how);
        N.runPass(a, N.PRACTICE, how).forEach((t, k) => {
          threads++;
          if (thread(t) !== thread(y[k])) differ++;
        });
      }
      const loads = bare(N.loadMap(O.saveMap(b))) === bare(N.loadMap(N.saveMap(a)));
      say(
        !differ && bare(a) === bare(b) && loads,
        `1.7 ${J(how)} map ${seed}: ${differ} of ${threads} threads differ, ${loads ? 'its saved map loads the same' : 'its saved map loads differently'}`
      );
    }
}

if (only !== '1.7') {
  const known = new Map();
  let hit = 0;
  let miss = 0;
  if (answers && !existsSync(answers)) throw new Error(`No file ${answers}`);
  if (answers)
    for (const l of readFileSync(answers, 'utf8').split('\n'))
      if (l)
        try {
          const [k, v] = JSON.parse(l);
          known.set(k, v);
        } catch {
          /* half a line */
        }
  const model = async (messages, grammar, max = 80) => {
    const k = J([messages, grammar ?? '', max]);
    if (known.has(k)) {
      hit++;
      return known.get(k);
    }
    miss++;
    const lines = Object.fromEntries(grammar.split('\n').map(l => l.split(' ::= ')));
    const pick = n => (/^".*"/.test(lines[n] ?? '') ? /"([^"]*)"/.exec(lines[n])[1] : 'some words');
    return [...lines.root.matchAll(/"([^"]*)"|(\w+)/g)].map(m => (m[2] ? pick(m[2]) : m[1])).join('');
  };
  Object.defineProperty(model, 'id', { value: 'q06' });
  const N = load(now, 'SHORT, solveSteps, later, nextPick');
  const O = load(read('experiments/model-v2.1/engine.js'), 'PUZZLES, solve, nextPick');
  Object.assign(N.SET, { names: 'ignore', steps: 'first', fade: 'all', luck: 1, earlyBlame: 1, runOut: 'none' });
  const thread = t =>
    J([
      t.lines.map(l => [l.sentence, l.template, l.fillers]),
      t.answer,
      t.hops.map(h => [h.link, h.repeats, h.options.map(o => [o.id, o.strength, o.missed, o.score])])
    ]);
  const steps = ['event', 'goal', 'split', 'runs', 'catches', 'need', 'follows', 'check', 'answer'];
  const words = m =>
    J(
      Object.entries(m.words)
        .filter(([k]) => steps.includes(k.split('>')[1]))
        .sort()
    );
  const link = l => J([l.strength, l.uses, l.wins]);
  const sorted = o => J(Object.entries(o).sort());
  for (const mode of ['turn', 'worst'])
    for (const seed of [1, 2, 3]) {
      const a = N.newMap(seed);
      const b = O.newMap(seed);
      let differ = 0;
      for (let i = 0; i < 240; i++) {
        const p = N.nextPick(a, N.SHORT, mode);
        const q = O.nextPick(b, O.PUZZLES, mode);
        const x = await N.later(N.solveSteps(a, p, { model: 'q06' }), model);
        const y = await O.solve(b, q, model);
        if (p.id !== 'm-' + q.id || thread(x) !== thread(y)) differ++;
      }
      const map =
        Object.keys(b.links).every(k => link(a.links[k]) === link(b.links[k])) &&
        words(a) === words(b) &&
        sorted(a.mistakes) === sorted(b.mistakes);
      const old = N.loadMap(O.saveMap(b));
      const loads = sorted(old.practice) === sorted(a.practice) && J(old.mistakes) === J(a.mistakes);
      say(
        !differ && map && loads,
        `2.1 ${mode} map ${seed}: ${differ} of 240 threads differ, ${map ? 'same map' : 'different maps'}, ${loads ? 'its saved map loads the same' : 'its saved map loads differently'}`
      );
    }
  console.log(`2.1 ran on ${hit} stored answers and ${miss} made-up ones.`);
}
process.exit(fine ? 0 : 1);
