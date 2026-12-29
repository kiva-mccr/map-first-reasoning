// The second map: it looks at what the first map gets wrong and writes steps for it. Its own thoughts are lines too, and it learns which of its steps to take
// with the same code as the first map (mind.mjs). It hears only one thing about each thought: was the change kept or not. The judge stands outside it.
import { average, chance, choose, learn, newMap, shuffled, twin } from './mind.mjs';
import * as S from './story.mjs';
export const CALLS = 6, HOPS = 12;
const SYSTEM = `A machine answers questions about short stories. It only has steps. A step looks for sentences of a certain form and then writes a new sentence, or the answer. You help to find the steps it lacks. A step looks like this:
IF question: what is not safe?
IF sentence: [guard] guards the [thing]
IF sentence: [guard] is asleep
THEN answer: [thing]
or like this:
IF sentence: [A] is married to [B]
THEN sentence: [B] is married to [A]
A blank in square brackets can hold any one to four words, also an action. Blanks with the same name hold the same words, others hold different words. Use blanks for what changes from story to story.
Reply in one short sentence, unless you are asked to write steps.`;
const SAFE = `[a-zA-Z0-9' ,\\[\\]-]`, grammar = n => `root ::= step${' ("\\n" step)?'.repeat(n - 1)}\nstep ::= ("IF question: " t "?\\n")? s s? s? "THEN " ("answer" | "sentence") ": " t\ns ::= "IF sentence: " t "\\n"\nt ::= ${SAFE}{2,60}`;
const story = (p, i, said) => `Story ${i + 1}:\n${p.story.map(s => s.trim()).join(' ')}\nQuestion: ${p.ask}\nRight answer: ${p.answer}` + (said === undefined ? '' : `\nThe machine said: ${said ?? 'nothing'}`);
const size = p => p.story.join(' ').length, FITS = 420;

/* What a thought of the improver works on. fails: practice puzzles of one form of question that the first map gets wrong. */
const failing = (map, pool) => { const by = new Map(); for (const p of pool) { const k = S.kindOf(p); (by.get(k) ?? by.set(k, []).get(k)).push(p); } const was = map.seen; map.seen = 2e6; const out = [...by].map(([kind, all]) => { const done = all.map(p => ({ p, th: S.think(map, p, { learning: false }) })); return { kind, all, fails: done.filter(x => !S.isRight(x.th)), good: done.filter(x => S.isRight(x.th)) }; }).filter(g => g.all.length >= 4 && g.fails.length / g.all.length > 0.1); map.seen = was; return out; };
const pickGroup = (t, how) => { const g = t.groups, tries = k => t.log.filter(x => x.kind === k).length, by = f => [...g].sort((a, b) => f(b) - f(a) || (a.kind < b.kind ? -1 : 1))[0]; return how === 'most' ? by(x => x.fails.length / (1 + tries(x.kind))) : how === 'some' ? by(x => (x.good.length ? 1 : 0) - tries(x.kind) * 0.3) : by(x => -tries(x.kind) + 0.001 * t.luck(x.kind)); };
const describe = g => { const a = average(g.fails.map(x => +(x.th.answer === null))), told = average(g.all.map(p => +S.low(p.story.join(' ')).includes(S.low(p.answer)))); return [a > 0.5 ? 'no answer' : 'wrong answer', told > 0.9 ? 'answer in the story' : 'answer not in the story', average(g.all.map(p => p.story.length)) > 8 ? 'long stories' : 'short stories', g.good.length ? 'sometimes right' : 'never right']; };

/* The improver's steps to start with, written by hand: looking, thinking, writing, trying. ask: the LLM fills in the rest. */
const once = id => t => !t.did.includes(id), after = (...ids) => t => ids.some(i => t.did.includes(i));
const LOOK = ['most', 'some', 'new'], TAKE = ['short', 'differ'];
const code = (id, name, when, run) => ({ id, name, when, run, type: 'code' });
export const ask = (id, name, question, more = {}) => ({ id, name, question, type: 'ask', ...more });
export const BASIC = [
  code('most', 'Look at what fails most', t => !t.group, t => look(t, 'most')), code('some', 'Look at what is sometimes right', t => !t.group && t.groups.some(g => g.good.length), t => look(t, 'some')), code('new', 'Look at what was tried least', t => !t.group, t => look(t, 'new')),
  code('short', 'Take the shortest failed stories', t => t.group && !t.shown, t => take(t, [...t.group.fails].sort((a, b) => size(a.p) - size(b.p)).slice(0, 12))), code('differ', 'Take any failed stories', t => t.group && !t.shown, t => take(t, t.group.fails)),
  code('beside', 'Put a solved story beside them', t => t.shown && once('beside')(t) && !t.draft && t.group.good.some(x => size(x.p) < 300), t => { const { p, th } = t.pick(t.group.good.filter(x => size(x.p) < 300), 1)[0]; t.say(`This one it gets right:\n${p.story.map(s => s.trim()).join(' ')}\nQuestion: ${p.ask}\nThe machine wrote: ${th.lines.slice(p.story.length + 1).map(l => l.sentence).join('. ')}.`); }),
  code('went', 'Read how the thought went wrong', t => t.shown && once('went')(t) && !t.draft && t.shown[0].th.hops.length > 0, t => t.say(`On story 1 the machine wrote: ${t.shown[0].th.lines.slice(t.shown[0].p.story.length + 1).map(l => l.sentence).join('. ')}.`)),
  code('have', 'Recall the steps it has', t => t.shown && once('have')(t) && !t.draft && stepsAbout(t).length > 0, t => t.say(`The machine already has these steps:\n${stepsAbout(t).map(S.asText).join('\n')}`)),
  ask('settles', 'Say what settles the answer', 'For each story, which sentences settle the answer?'), ask('shares', 'Say what the stories share', 'What do these stories have in common in how the answer is found?'),
  ask('back', 'Work backwards from the answer', 'Start from the right answer of story 1 and work backwards. What must be known just before it?'), ask('changes', 'Say what changes and what stays', 'Which words change from story to story, and which words stay the same?'),
  { id: 'one', name: 'Write the missing step', type: 'write', n: 1 }, { id: 'chain', name: 'Write a few small steps', type: 'write', n: 3 },
  code('try', 'Try it on these stories', t => t.draft && !t.tried, tryOut),
  { id: 'mend', name: 'Mend it', type: 'write', n: 3, when: t => t.tried && t.tried.right < t.shown.length && t.did.filter(x => x === 'mend').length < 2, says: 'Not good enough. Write the step or steps again, so that they work.' },
  { id: 'widen', name: 'Make it fit more wordings', type: 'write', n: 3, when: t => t.draft && once('widen')(t), says: 'Write the step or steps again, so that they also fit stories with other words.' },
  code('hand', 'Hand it in', t => !!t.draft, t => { t.done = true; })
];
function look(t, how) { const g = (t.group = pickGroup(t, how)); t.words = describe(g); if (t.log.some(x => x.kind === g.kind && !x.kept)) t.words.push('tried before'); t.line(`The machine fails ${g.fails.length} of ${g.all.length} questions like “${g.fails[0].p.ask}” (${t.words.join(', ')}).`); }
function take(t, from) { const l = [...from].filter(x => size(x.p) < FITS); t.shown = t.pick(l.length ? l : [...from].sort((a, b) => size(a.p) - size(b.p)).slice(0, 1), 3); let n = 0; t.shown = t.shown.filter((x, i) => !i || (n += size(x.p)) < 600); t.say(t.shown.map((x, i) => story(x.p, i, x.th.answer)).join('\n\n')); }
const stepsAbout = t => { const w = new Set(t.shown.flatMap(x => S.low(x.p.story.join(' ') + ' ' + x.p.ask).split(' ').filter(y => y.length > 2))); return Object.values(t.map.steps).map(s => [s.if.filter(c => S.low(c.text.replace(/\[[^\]]+\]/g, '')).split(' ').some(y => w.has(y))).length, s]).filter(x => x[0]).sort((a, b) => b[0] - a[0]).slice(0, 3).map(x => x[1]); };
function tryOut(t) {
  const all = { ...t.map.steps, ...Object.fromEntries(t.draft.map(s => [s.id, s])) }, m = twin(t.map); let right = 0; const said = [];
  for (const [i, { p }] of t.shown.entries()) { for (let k = 0; k < 4; k++) S.think(m, p, { only: all }); const th = S.think(m, p, { only: all, learning: false }), ok = S.isRight(th); right += ok; said.push(`Story ${i + 1}: ${ok ? 'right' : th.answer === null ? 'no answer' + (th.hops.length ? ', it wrote: ' + th.lines.slice(p.story.length + 1).map(l => l.sentence).slice(-2).join('. ') : ', no step fits') : `wrong, it said ${th.answer}`}.`); }
  t.tried = { right }; t.say(`I tried it with the machine. ${said.join(' ')}`);
}
const allowed = (s, t) => s.type === 'code' ? s.when(t) : s.type === 'ask' ? t.shown && !t.draft && once(s.id)(t) && t.calls < CALLS - 1 : t.calls < CALLS && (s.when ? s.when(t) : t.shown && !t.draft);
const user = (t, text) => { const last = t.chat.at(-1); if (last[0] === 'user') last[1] += '\n\n' + text; else t.chat.push(['user', text]); };

/* One thought of the improver about the first map. random: every pick by luck, for comparison. Returns the thought with its draft. */
export async function improve(me, map, pool, log, llm, { random = false, seedOf = 0, force = null } = {}) {
  const t = { map, groups: failing(map, pool), log, chat: [['system', SYSTEM]], lines: [], did: [], hops: [], calls: 0, words: [], done: false, last: 'start', n: 0 };
  if (!t.groups.length) return null;
  t.luck = k => chance(me.seed, me.seen, seedOf, t.n++, k.length); t.pick = (l, n) => shuffled(l, me.seed, me.seen, 5 + t.n++).slice(0, n); t.line = s => t.lines.push(s); t.say = s => { t.line(s); user(t, s); };
  while (!t.done && t.did.length < HOPS) {
    const opts = Object.values(me.steps).filter(s => allowed(s, t)); if (!opts.length) break;
    let o = choose(me, t.last, t.words, opts.map(s => ({ id: s.id, step: s })), t.did.length, random)[0]; if (force && t.shown && !t.did.includes(force) && opts.some(s => s.id === force)) o = { id: force, step: me.steps[force] };
    const s = o.step; t.did.push(s.id); t.hops.push({ link: t.last + '>' + s.id, id: s.id, rested: true, ends: false }); t.last = s.id;
    if (s.type === 'code') s.run(t);
    else {
      const w = s.type === 'write'; user(t, w ? (s.says ?? (s.n > 1 ? 'Write two or three small steps that together lead to the answer.' : 'Write the one step the machine lacks.')) : s.question);
      const said = await llm.ask(t.chat, { max: w ? 40 + 45 * s.n : 45, turn: Math.floor(chance(me.seed, me.seen, seedOf, t.calls) * 4), ...(w ? { grammar: grammar(s.n) } : {}) }).catch(e => { if (!/too long/.test(e.message)) throw e; return ''; });
      t.calls++; t.chat.push(['assistant', said]); t.line(`${s.name}: ${said}`); if (w) { const got = S.readSteps(said); if (got.length) { t.draft = got; t.tried = null; } }
    }
  }
  t.draft = t.draft?.filter(s => !map.steps[s.id]); if (!t.draft?.length) t.draft = null; return t;
}
/* The judge. Copies of the first map, with and without the new steps, practise on the judge's own puzzles and are compared on others of them.
   shelf: harmless steps that were refused before for this kind of question. Small steps often help only together, so the new ones are also tried with them. */
export const BAR = { up: 0.08, harm: 0.03, shelf: 8 };
export function judge(map, draft, kind, gate, seed, shelf = []) {
  const own = gate.filter(p => S.kindOf(p) === kind), rest = gate.filter(p => S.kindOf(p) !== kind), cut = (l, n) => { const s = shuffled(l, seed, l.length); return [s.slice(0, Math.min(n, s.length >> 1)), s.slice(Math.min(n, s.length >> 1)).slice(0, n)]; }, [a, x] = cut(own, 40), [b, y] = cut(rest, 80);
  const run = (steps, less) => { const m = twin(map); if (less) delete m.steps[less]; for (const s of steps) m.steps[s.id] = s; for (let k = 0; k < 4; k++) for (const p of shuffled([...a, ...b], seed, k)) S.think(m, p); return [average(S.score(m, x, 3e6)), average(S.score(m, y, 4e6))]; };
  const base = run([]), fine = r => r[0] - base[0] >= BAR.up && base[1] - r[1] <= BAR.harm, old = shelf.filter(s => !draft.some(d => d.id === s.id));
  let steps = draft, now = run(draft); const alone = now;
  if (old.length) { const r = run([...draft, ...old]); if (r[0] > now[0] + 0.02 && (fine(r) || !fine(now))) { steps = [...draft, ...old]; now = r; } }
  if (!fine(now)) return { kept: false, up: now[0] - base[0], harm: base[1] - now[1], shelf: base[1] - alone[1] <= BAR.harm && alone[0] >= base[0] - 0.02 ? draft : [] };
  /* What adds nothing is left out again, and an older step goes if the map is better without it. */
  for (const s of [...steps].reverse()) if (steps.length > 1) { const less = steps.filter(z => z !== s), r = run(less); if (r[0] >= now[0] && r[1] >= now[1]) { steps = less; now = r; } }
  const drop = []; for (const id of Object.keys(map.steps)) { const r = run(steps, id); if (r[0] >= now[0] && r[1] >= now[1] && r[0] + r[1] > now[0] + now[1] + 0.03) { drop.push(id); break; } }
  return { kept: true, up: now[0] - base[0], harm: base[1] - now[1], steps, drop, together: steps.some(s => old.includes(s)) };
}
/* What the judge decided is carried out, and kept on the map: map.shelf by kind of question. */
export function settle(map, t, gate, seed) {
  const kind = t.group.kind, shelf = ((map.shelf ??= {})[kind] ??= []); if (!t.draft) return { kept: false, up: 0, harm: 0 };
  const v = judge(map, t.draft, kind, gate, seed, shelf);
  if (v.kept) { for (const s of v.steps) map.steps[s.id] = s; for (const id of v.drop) delete map.steps[id]; map.shelf[kind] = shelf.filter(s => !v.steps.includes(s)); } else map.shelf[kind] = [...shelf.filter(s => !v.shelf.some(z => z.id === s.id)), ...v.shelf].slice(-BAR.shelf);
  return v;
}
export const learned = (me, t, kept) => learn(me, t.words, t.hops, kept, !kept);
export const newImprover = seed => newMap(seed, BASIC);
