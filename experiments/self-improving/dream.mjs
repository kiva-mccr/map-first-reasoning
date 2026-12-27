// A map that makes up its own practice by joining puzzles it got right. Rules in dream.md, written before the first score.
// node dream.mjs <maps> <rounds> [first map's seed] [seed of the scored puzzles] [later]
import { isMainThread } from 'node:worker_threads';
import { writeFileSync } from 'node:fs';
import { read } from '../../parts.mjs';
import { fresh } from './fresh.mjs';
import { pool, mean, margin } from './pool.mjs';
import { standIn } from '../../test/lifeline.mjs';

const SIDES = ['practice only', 'retold', 'dreams, scored mix kept out', 'dreams, anything goes'], MIXES = { mixCarry: [['carries', 'stays'], ['follows']], mixLiar: [['ruleout', 'liar', 'trust'], ['follows']] }, LATER = { 'practice only, LLM when stuck': 0, 'dreams, anything goes, LLM when stuck': 2, 'the same, one thought in four': 4 }, CALM = 4;      // dreams start after this many rounds
export const load = () => { const E = new Function(read('src/engine.js') + '\nreturn { SET, MEM, T, PRACTICE, newMap, solve, isRight, restedOn, shuffled, chance, lower, hash };')(); Object.assign(E.SET, { fill: 'memory', starter: 'all' }); return E; };

const SMALL_WORDS = new Set('is are was were in of at to than has had and or if not says that always every'.split(' '));
/* The parts of a line that could be something else: "the ring", a name, or a whole happening such as "the cat hides". Null if it is no plain fact. */
const same = s => s.replace(/[.?!]+$/, '').replace(/^(The|A|An|If|Every)\b/, w => w.toLowerCase());
function shape(sentence) {
  const s = same(sentence), words = s.split(' '); if (/[,]/.test(s) || /^(if|every)\b/.test(s)) return null;
  if (!words.some(w => SMALL_WORDS.has(w))) return words.length > 1 ? { frame: '*', parts: [s] } : null;
  const parts = [], frame = s.replace(/\bthe [a-z]+(?: [a-z]+)*?(?= (?:is|in|than|or|not|has)\b|$)|\b[A-Z][a-z]+/g, m => { parts.push(m); return '*'; });
  return parts.length ? { frame, parts } : null;
}
const rename = (s, pairs) => { const marks = pairs.reduce((r, [a], i) => r.replace(new RegExp(`\\b${a}\\b`, 'gi'), `#${i}#`), s); return marks.replace(/#(\d+)#/g, (_, i) => pairs[i][1]).replace(/^./, c => c.toUpperCase()); };
const nouns = s => new Set([...(s.match(/\b(?:the|The) [a-z]+(?: [a-z]+)?/g) ?? []).map(x => x.toLowerCase()), ...(s.replace(/^(The|If|Every|A|An|Who|Which|What|Where|How) /, '').match(/\b[A-Z][a-z]+/g) ?? [])]);

/* What a right thought leaves to dream with: the fact its answer came from, the story lines behind it, and the steps it took. */
function keepsake(E, th) {
  const rested = E.restedOn(th), end = th.lines.at(-1), at = end.fillers[0]?.line, last = th.lines[at - 1], told = th.puzzle.story.length;
  const steps = [...rested].map(n => th.lines[n - 1].template).filter(t => t && t !== 'answer');
  const behind = new Set(), walk = n => { if (!n || behind.has(n)) return; behind.add(n); const l = th.lines[n - 1]; [...(l.from ?? []), ...l.fillers.map(f => f.line)].forEach(walk); }; walk(at);
  const used = [...behind].filter(n => n <= told).sort((a, b) => a - b);
  /* A fact with a word no story line has, such as "wins", is the map's own invention, so it is not built on. */
  const said = used.map(n => th.lines[n - 1].sentence.toLowerCase()).join(' '), made = last?.template && last.kind === 'fact' ? factOf(last) : null, fact = made && made.toLowerCase().split(' ').every(w => w === 'is' || w === 'in' || said.includes(w)) ? made : null;
  return { puzzle: th.puzzle, steps: [...new Set(steps)], used, fact };
}
const factOf = l => { const s = l.sentence, by = Object.fromEntries(l.fillers.map(f => [f.blank, f.words]));
  return { follows: by['new fact'], carries: `${by.thing} is in ${by.place}`, stays: `${by.thing} is in ${by.place}`, ruleout: by['what is left'], rule: by.result, because: by.cause, flip: `${by.Y} is ${by.that} than ${by.X}` }[l.template] ?? null; };

/* One dream, or null if nothing fits. ban: two groups of steps that may not meet in one story. */
export function dream(E, map, kept, n, ban) {
  const list = [...kept.values()]; if (list.length < 2) return null;
  for (let go = 0; go < 60; go++) {
    const pick = (l, k) => l[Math.floor(E.chance(map.seed, 77, n, go, k) * l.length)], a = pick(list, 1), b = pick(list, 2); if (a === b || !a.fact || !a.steps.length) continue;
    const steps = new Set([...a.steps, ...b.steps]); if (ban && ban.every(g => g.some(s => steps.has(s))) || steps.has('because') && steps.has('rule')) continue;      // looking for a cause and following one don't join: the new cause would explain itself
    const f = shape(a.fact); if (!f) continue;
    const spots = b.used.filter(i => { const [s, kind] = b.puzzle.story[i - 1], g = kind === 'fact' && shape(s); return g && g.frame === f.frame && g.parts.length === f.parts.length; }); if (!spots.length) continue;
    const at = pick(spots, 3), g = shape(b.puzzle.story[at - 1][0]), pairs = g.parts.map((p, i) => [p, f.parts[i]]).filter(([x, y]) => x.toLowerCase() !== y.toLowerCase());
    const lines = a.used.map(i => a.puzzle.story[i - 1]), others = b.puzzle.story.filter((_, i) => i !== at - 1).map(([s, kind]) => [rename(s, pairs), kind]);
    /* Nothing else may be in both stories, or the two would mix in ways nobody checked. */
    const shared = new Set(f.parts.map(p => p.toLowerCase())), inA = new Set(lines.flatMap(([s]) => [...nouns(s)])), inB = [b.puzzle.ask, ...b.puzzle.story.map(([s]) => s)].flatMap(s => [...nouns(s)]); if (inB.some(w => [...inA].some(v => v === w || v.startsWith(w + ' ') || w.startsWith(v + ' ')) )) continue;
    if (f.frame === '*' && lines.some(([s]) => others.some(([o]) => o === s))) continue;
    const story = [...others.slice(0, at - 1), ...lines, ...others.slice(at - 1)], answer = rename(b.puzzle.answer, pairs);
    if (new Set(story.map(s => s[0])).size < story.length) continue;
    return { id: `dream-${n}`, family: 'dream', held: false, story, ask: rename(b.puzzle.ask, pairs), answer: b.puzzle.answer[0] === b.puzzle.answer[0].toLowerCase() ? answer.replace(/^./, c => c.toLowerCase()) : answer, table: [], from: [a.puzzle.id, b.puzzle.id], steps: [...steps] };
  }
  return null;
}
const NAMES = 'Ana Ben Cal Dora Eli Fay Gus Hana Ivo June Kai Lena Max Nora Omar Pia'.split(' ');
/* The same puzzle about other people and animals. */
export function retell(E, map, p, n) {
  const all = [...new Set([p.ask, ...p.story.map(s => s[0])].flatMap(s => s.match(/\b[A-Z][a-z]+/g) ?? []))].filter(w => NAMES.includes(w)), free = E.shuffled(NAMES.map(id => ({ id })), map.seed, 9000 + n).map(x => x.id), pairs = all.map((w, i) => [w, free[i]]);
  return { ...p, id: `dream-${n}`, family: 'dream', story: p.story.map(([s, k]) => [rename(s, pairs), k]), ask: rename(p.ask, pairs), answer: NAMES.includes(p.answer) ? rename(p.answer, pairs) : p.answer, table: [] };
}
/* Works the answer out from the story in its own way, without the engine. Null when it can't tell. */
export function check(p) {
  const at = {}, has = {}, where = {}, gone = {}, maybe = {}, over = [], ifs = [], now = new Set(), lies = new Set(), said = []; const c = s => s.toLowerCase();
  for (const [line] of p.story) { const s = c(line).replace(/\.$/, ''); let m;
    if (m = /^if (.+), (.+)$/.exec(s)) ifs.push([m[1], m[2]]); else if (m = /^(\w+) says (.+) is in (.+)$/.exec(s)) said.push(m.slice(1)); else if (m = /^(\w+) always lies$/.exec(s)) lies.add(m[1]); else if (/always/.test(s)) return null;
    else if (m = /^then (.+) was moved to (.+)$/.exec(s)) at[m[1]] = m[2]; else if (m = /^(.+) is not in (.+)$/.exec(s)) (gone[m[1]] ??= new Set()).add(m[2]); else if (m = /^(.+) is in (.+)$/.exec(s)) { if (/ or /.test(m[2])) maybe[m[1]] = m[2].split(/, | or /); else at[m[1]] = m[2]; }
    else if (m = /^(\w+) is (\w+) than (\w+)$/.exec(s)) over.push(m.slice(1)); else if (m = /^(\w+) (?:picked up|took|grabbed) (.+)$/.exec(s)) { has[m[2]] = m[1]; if (where[m[1]]) at[m[2]] = where[m[1]]; } else if (m = /^(\w+) (?:put down|dropped|left) (.+)$/.exec(s)) { delete has[m[2]]; if (where[m[1]]) at[m[2]] = where[m[1]]; }
    else if (m = /^(\w+) (?:went|moved|walked) to (.+)$/.exec(s)) { where[m[1]] = m[2]; for (const t in has) if (has[t] === m[1]) at[t] = m[2]; } else now.add(s); }
  for (const [who, t, place] of said) if (lies.has(who)) (gone[t] ??= new Set()).add(place);
  for (const t in maybe) { const l = maybe[t].filter(x => !gone[t]?.has(x)); if (l.length === 1) at[t] = l[0]; }
  const q = c(p.ask); let m;
  if (m = /^(?:which \w+ is|where is|which \w+ holds|where can you find|which \w+ (?:really )?hides) (.+?)(?: (?:really|truly))?(?: (?:in|now|hidden))?\?$/.exec(q)) { let x = m[1]; for (let i = 0; at[x] && i < 20; i++) x = at[x]; return x === m[1] ? null : x; }
  if (m = /^(?:who|which one) is the (\w+)(?: of them all)?\?$/.exec(q)) { const all = new Set(over.flatMap(o => [o[0], o[2]])), stem = w => w.replace(/(est|er)$/, ''), up = over.filter(o => stem(o[1]) === stem(m[1])), rest = over.filter(o => stem(o[1]) !== stem(m[1])), beaten = new Set([...up.map(o => o[2]), ...rest.map(o => o[0])]), top = [...all].filter(x => !beaten.has(x)); return top.length === 1 ? top[0] : null; }
  if (/what happens in the end|what does it all lead to|last thing that happens/.test(q)) { let x = [...now]; for (let i = 0; i < 20; i++) { const y = ifs.filter(r => x.includes(r[0])).map(r => r[1]); if (!y.length) break; x = y; } return x.length === 1 ? x[0] : null; }
  if (/what set it all off|what started it|first cause|first thing/.test(q)) { const ends = [...now].map(x => { for (let i = 0; i < 20; i++) { const r = ifs.find(r => r[1] === x); if (!r) break; x = r[0]; } return x; }); return ends; }
  return null;
}
export function raise(E, side, ban, { seed, rounds }) {
  const every = LATER[side] ?? 2, help = side in LATER ? { help: true, teacher: standIn(E, .3) } : {}; if (side in LATER) Object.assign(E.SET, { notes: 'on', askWhen: 'stuck', askMore: 'on' });
  const map = E.newMap(seed), kept = new Map(), did = { dreams: 0, right: 0, wrong: 0, unsure: 0, joined: {}, bad: [] }; let n = 0;
  for (let r = 0; r < rounds; r++) for (const p of E.shuffled(E.PRACTICE, seed, r)) {
    let q = p; n++;
    if (side !== 'practice only' && every && r >= CALM && n % every === 1) {
      q = side === 'retold' ? retell(E, map, p, n) : dream(E, map, kept, n, ban) ?? p;
      if (q !== p && side !== 'retold') { did.dreams++; const all = q.story.map(s => s[0]).join(' '); if (ban && (ban[0].includes('carries') ? /picked up|put down|gave/ : / lies| or |not in/).test(all) && / is in the /.test(q.ask + all) && q.steps.includes('follows')) throw new Error('A dream like the scored mix: ' + all); const w = check(q), ok = w === null ? null : [w].flat().some(x => E.isRight({ answer: x, puzzle: q })); if (ok === null) did.unsure++; else if (!ok) { did.wrong++; if (did.bad.length < 5) did.bad.push({ ...q, checked: w }); } const k = q.steps.sort().join('+'); did.joined[k] = (did.joined[k] ?? 0) + 1; }
    }
    const th = E.solve(map, q, q === p ? help : {}); did.calls = (did.calls ?? 0) + (th.asks ?? []).reduce((a, x) => a + x.requests, 0);
    if (q !== p) { delete map.practice[q.id]; if (E.isRight(th)) did.right++; } else if (E.isRight(th) && E.MEM.onTopic(th)) kept.set(p.id, keepsake(E, th));
  }
  return { map, did };
}
export default function run({ side, seed, rounds, puzzles }) {
  const E = load(), far = fresh(puzzles), test = (map, l) => { const c = { ...structuredClone({ ...map, templates: [], memory: 0 }), templates: map.templates, memory: map.memory }; return mean(l.map((p, i) => { c.puzzlesSeen = 1e6 + i; return +E.isRight(E.solve(c, p, { learning: false })); })); }, of = f => far.filter(p => p.family === f || p.held === f), rows = [];
  for (const mix in MIXES) { const { map, did } = raise(E, side, side.endsWith('kept out') ? MIXES[mix] : null, { seed, rounds }); rows.push({ out: test(map, of(mix)), practised: test(map, E.PRACTICE), story: test(map, of('story')), wording: test(map, of('wording')), mixGift: test(map, of('mixGift')), did }); if (!side.startsWith('dreams, scored')) { rows.push({ ...rows[0], out: test(map, of('mixLiar')) }); break; } }
  return { ...Object.fromEntries(['practised', 'story', 'wording', 'mixGift'].map(k => [k, mean(rows.map(r => r[k]))])), 'kept-out mix': mean(rows.map(r => r.out)), mixCarry: rows[0].out, mixLiar: rows[1].out, did: rows.map(r => r.did) };
}
if (isMainThread && process.argv[1].endsWith('dream.mjs')) {
  const [, , maps, rounds, first = 4100, puzzles = 6621, later] = process.argv, sides = later ? Object.keys(LATER) : SIDES, res = await pool(import.meta.url, sides.flatMap(side => Array.from({ length: +maps }, (_, i) => ({ side, seed: +first + i, rounds: +rounds, puzzles: +puzzles })))), of = i => res.slice(i * maps, (i + 1) * maps), pc = x => (100 * x).toFixed(1), KEYS = ['kept-out mix', 'mixCarry', 'mixLiar', 'mixGift', 'practised', 'story', 'wording'];
  sides.forEach((s, i) => { const l = of(i), d = l.flatMap(o => o.did); console.log(`\n${s}: ${mean(d.map(x => x.dreams)).toFixed(0)} dreams a map, ${mean(d.map(x => x.calls)).toFixed(0)} calls, ${pc(d.reduce((a, x) => a + x.wrong, 0) / Math.max(1, d.reduce((a, x) => a + x.dreams, 0)))}% with a wrong answer, ${d.reduce((a, x) => a + x.unsure, 0)} the checker can't tell`);
    for (const k of KEYS) console.log(`  ${k}: ${pc(mean(l.map(o => o[k])))}  ${[0, 1].filter(b => b < i).map(b => { const e = l.map((o, m) => o[k] - of(b)[m][k]); return `against ${sides[b]} ${pc(mean(e))} ±${pc(margin(e))}`; }).join(', ')}`); });
  writeFileSync(new URL(later ? 'results/dream-later.json' : 'results/dream.json', import.meta.url), JSON.stringify(sides.map((s, i) => ({ side: s, maps: of(i).map(o => ({ ...o, did: o.did.map(({ bad, ...d }) => d) })) })), null, 1));
}
