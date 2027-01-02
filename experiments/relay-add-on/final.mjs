// The comparison the rules ask for. node final.mjs <folder with what was read> <trial.mjs's result> <others.mjs's result>, with ANSWERS
// Draws are of questions. A map's score on a question is the mean over the maps.
import { llm } from '../reading/llm.mjs';
import { alone, wordIn } from '../thinking/ask.mjs';
import { lead, meanOf } from '../thinking/common.mjs';
import { load } from '../thinking/files.mjs';

const [folder, trial, others] = process.argv.slice(2);
const WORDS =
  'aunt brother daughter daughter-in-law father father-in-law granddaughter grandfather grandmother grandson mother mother-in-law nephew niece sister son son-in-law uncle husband wife'.split(' ');
const { ask } = llm(4);
const maps = load(trial);
const rest = load(others);
const tests = ['test', 'two-test'];
const score = {};
for (const t of tests) {
  const list = load(`${folder}/${t}.json`);
  const said = await Promise.all(list.map(async p => wordIn(await ask(alone(p, WORDS, [], 'steps'), '', 400), WORDS)));
  const of = f => meanOf(maps.map(m => m.out[t].map(x => +f(x))));
  score[t] = {
    '+Relay right': of(x => x.right),
    '+Relay wrong': of(x => !x.right && !x.unsure),
    "+Relay said I'm not sure": of(x => x.unsure),
    "today's Relay right": rest[t].map(x => +x.loopRight),
    "today's Relay wrong": rest[t].map(x => +(x.loop !== null && !x.loopRight)),
    'better reading right': rest[t].map(x => +x.betterRight),
    'better reading wrong': rest[t].map(x => +(x.better !== null && !x.betterRight)),
    'LLM alone right': list.map((p, i) => +(said[i] === p.answer)),
    'LLM alone wrong': list.map((p, i) => +(said[i] !== null && said[i] !== p.answer))
  };
}
score.both = Object.fromEntries(Object.keys(score.test).map(k => [k, [...score.test[k], ...score['two-test'][k]]]));
for (const [t, s] of Object.entries(score)) {
  console.log(`\n${t}, ${s['+Relay right'].length} questions`);
  for (const [k, l] of Object.entries(s)) console.log('  ', k.padEnd(28), ((100 * l.reduce((a, b) => a + b, 0)) / l.length).toFixed(1));
  for (const [a, b] of [['right', "today's Relay"], ['right', 'better reading'], ['right', 'LLM alone'], ['wrong', "today's Relay"], ['wrong', 'better reading']]) {
    const r = lead(s[`+Relay ${a}`], s[`${b} ${a}`]);
    console.log(`   +Relay ${a}, against ${b}: ${r.by.toFixed(1)} (${r.low.toFixed(1)} to ${r.high.toFixed(1)})`);
  }
}
const each = maps.map(m => tests.flatMap(t => m.out[t]));
console.log('\neach map right:', each.map(l => ((100 * l.filter(x => x.right).length) / l.length).toFixed(0)).join(' '));
const tried = each.flat().filter(x => x.rereads);
console.log('thoughts with a reread', ((100 * tried.length) / each.flat().length).toFixed(0) + '%', '| rereads a question', (each.flat().reduce((a, x) => a + x.rereads, 0) / each.flat().length).toFixed(2));
