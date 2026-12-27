// Where does it go wrong, by kind of puzzle, and what does a wrong thread look like?
import { engine } from './engine.mjs';
const res = {}, wrongs = {};
for (const fill of ['table', 'memory']) for (const seed of [500, 501, 502]) {
  const E = engine({ fill }); if (fill === 'memory') E.useMemory(E.teach(E.newMemory(), E.PRACTICE.flatMap(E.examplesFrom)));
  const map = E.newMap(seed); for (let i = 0; i < 15; i++) E.runPass(map, E.PRACTICE);
  for (const p of E.HARDER) { const th = E.solve(map, p, { learning: false }); ((res[p.family] ??= {})[fill] ??= []).push(+E.isRight(th)); if (fill === 'memory' && !E.isRight(th)) wrongs[p.family] ??= [p.ask, '=' + p.answer, ...th.lines.map(l => (l.template ?? '') + ': ' + l.sentence)]; }
}
for (const f in res) console.log(f.padEnd(8), ...Object.entries(res[f]).map(([k, v]) => k + ' ' + (100 * v.reduce((a, b) => a + b) / v.length).toFixed(0)));
for (const f of process.argv.slice(2)) console.log('\n' + (wrongs[f] ?? ['none']).join('\n  '));
