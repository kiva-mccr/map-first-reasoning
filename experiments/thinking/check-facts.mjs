// How good are the facts? Against everything that follows from the set's own facts. node check-facts.mjs <data> <facts.json...>
import { kin } from './kin.mjs';
import { load } from './common.mjs';
import { practise, think, HOW } from './map.mjs';
HOW.most = 3000;
const judge = practise(kin(process.argv[2], 'train').slice(0, 4000).map(p => ({ facts: p.true, ask: p.ask, answer: p.answer })));
for (const f of process.argv.slice(3)) {
  let told = 0, found = 0, turned = 0, right = 0, wrong = 0, open = 0; const bad = [];
  for (const p of load(f)) {
    const has = new Set(p.facts.map(x => x.join('|'))), pairs = new Set(p.facts.map(x => [x[0], x[2]].sort().join('|')));
    for (const t of p.true) { told++; if (has.has(t.join('|'))) found++; else if (pairs.has([t[0], t[2]].sort().join('|'))) turned++; }
    const all = new Map(think(judge, p.true).notes.filter(n => n.sure > 0.3).map(n => [n.who + '|' + n.whom, n.word]));
    for (const [a, w, b] of p.facts) { const t = all.get(a + '|' + b); if (!t) open++; else if (t === w) right++; else { wrong++; bad.push(`${a}|${w}|${b} not ${t}`); } }
  }
  const pc = x => Math.round(100 * x / told);
  console.log(f, `true facts found ${pc(found)}%, only the pair ${pc(turned)}%; of the facts read: right ${right}, wrong ${wrong}, can't say ${open}`); if (process.env.SHOW) console.log(bad.slice(0, 15).join('\n'));
}
