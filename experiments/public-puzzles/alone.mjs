// The LLM alone on the same puzzles, asked for the answer only, or to work step by step first.
// node alone.mjs <folder with babi/ and bbh/> <puzzles a kind, at most 10> <test|valid> <answer|steps|thinking> <save>
import { writeFileSync } from 'node:fs';
import { read } from '../../parts.mjs'; import { answersOf, babi, bbh, judge, sample } from './puzzles.mjs'; import { llm } from './llm.mjs';
const [, , data, n, split, way, save] = process.argv, E = new Function(read('src/engine.js') + '\nreturn { SHORT, FRESH, plain };')();
const used = new Set([...E.SHORT, ...E.FRESH].map(p => p.story.map(s => s[0]).join('\n') + '|' + p.ask)), all = [...babi(`${data}/babi/${split}.jsonl`, { used }), ...bbh(data + '/bbh')], right = judge(E.plain, answersOf(all)), list = sample(all, 10, 7, +n);
const { ask, tokens } = await llm({ slots: 8, size: 3072 }), max = { answer: 24, steps: 400, thinking: 1500 }[way], out = [], queue = [...list];
const SAY = { answer: 'Reply with the answer only, in as few words as possible.', steps: 'Work it out step by step in a few short sentences. Then end with a line that says "Answer:" and the answer in as few words as possible.', thinking: 'Reply with the answer only, in as few words as possible.' }[way];
const hint = p => p.options ? ' The answer is one of the choices.' : p.kind.startsWith('10.') ? ' The answer is yes, no or maybe.' : p.answerIn === 'yes or no' ? ' The answer is yes or no.' : p.kind.startsWith('19.') ? ' The answer is two directions, such as "north, east".' : '';
const last = s => { const at = s.toLowerCase().lastIndexOf('answer:'); return (at < 0 ? s.trim().split('\n').pop() : s.slice(at + 7)).replace(/\*/g, '').trim().split('\n')[0]; };
await Promise.all(Array.from({ length: 8 }, async () => {
  for (let p; (p = queue.shift());) {
    const text = p.options ? `${p.text}\nChoices:\n${p.options.map((o, i) => `(${'ABC'[i]}) ${o}`).join('\n')}` : p.set === 'bAbI' ? `${p.text}\n\n${p.ask}` : p.text;
    const whole = await ask([{ role: 'user', content: `${text}\n\n${SAY}${hint(p)}` }], undefined, max, way === 'thinking'), end = whole.split('</think>'), said = way === 'thinking' ? end.length > 1 ? last(end[1]) : null : last(whole);
    out.push({ id: p.id, set: p.set, kind: p.kind, known: !!p.known, answerIn: p.answerIn, want: p.answer, said, right: right(p, said), tokens: tokens(whole), cut: tokens(whole) >= max }); if (out.length % 40 === 0) console.error(way, out.length, 'of', list.length);
  }
}));
writeFileSync(save, JSON.stringify(out)); const pc = l => (100 * l.filter(r => r.right).length / l.length).toFixed(0); for (const k of [...new Set(list.map(p => p.kind))]) { const l = out.filter(r => r.kind === k); console.log(k.padEnd(30), pc(l), l.slice(0, 3).map(r => `${r.want}~${r.said}`).join(' ; ')); } console.log('all', pc(out), 'tokens', out.reduce((a, r) => a + r.tokens, 0), 'cut', out.filter(r => r.cut).length); process.exit(0);
