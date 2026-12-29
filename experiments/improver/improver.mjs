// The second map improves the first. It looks at a story the first map gets wrong, builds a new step out of it move by move, tries it, and hands it in.
// Its moves are general: take a sentence, take the question, put a blank where two sentences share or differ. None of them knows what a puzzle is about.
// Which move to make next is learned with the same code as the first map (mind.mjs), from one thing only: was the change kept or not.
import { average, chance, choose, learn, newMap, shuffled, twin } from './mind.mjs';
import * as S from './story.mjs';
/* HOPS: moves in one thought. WIDE: thoughts side by side in a round. TOPS: how many of them count as good. SHORT: a shorter way to the same draft is worth a little more. */
export const HOW = { HOPS: 16, WIDE: 4, WANDER: 3, TOPS: 4, NEW: 1, LOST: 0.1, SHORT: 0.97, BLOCKS: true, ASKS: 16, PATIENT: 40, TOGETHER: 0 };
const { low, same, LITTLE } = S;
const tokens = s => s.split(' ').filter(Boolean), big = w => w !== ',' && !LITTLE.has(w) && w[0] !== '[';
const cond = (kind, raw) => ({ kind, raw: raw.trim().replace(/[.?!]+$/, ''), text: low(raw) }), NAMES = 'abcdefghjk';
/* The question is read first and what the map asks itself last, when the blanks are filled. */
const RANK = { question: 2, line: 1, self: 0 };
const parts = d => [...d.if, d.then], lineConds = d => d.if.filter(c => c.kind === 'line');
export const stepOf = d => { const s = { if: [...d.if].sort((a, b) => RANK[b.kind] - RANK[a.kind]).map(c => ({ kind: c.kind, raw: c.raw, text: low(c.raw) })), then: { ...d.then } }; const names = new Map(); const tidy = x => x.replace(/\[[^\]]+\]/g, b => { if (!names.has(b)) names.set(b, `[${NAMES[names.size]}]`); return names.get(b); }); for (const c of s.if) { c.raw = tidy(c.raw); c.text = low(c.raw); } s.then.text = tidy(s.then.text); s.id = S.asText(s).toLowerCase(); return s; };
/* A draft can be tried if every sentence keeps a word of its own and the conclusion only uses blanks that are filled. */
export const sound = d => d && d.if.length && d.if.length <= 4 && d.if.every(c => tokens(c.text).some(w => w[0] !== '[' && w !== ',')) && S.blanksOf(d.then.text).every(b => d.if.some(c => c.raw.includes(b)));
/* Puts a blank for these words wherever they stand, also as "cats" for "cat". Articles in between don't count. */
const put = (raw, words, name) => { const want = tokens(words).map(same), l = raw.split(/(\s+|,)/), art = /^(the|a|an)$/i; for (let i = 0; i < l.length; i++) { if (!l[i].trim()) continue; let j = i, k = 0, end = -1; while (j < l.length && k < want.length) { const x = l[j]; if (!x.trim()) { j++; continue; } if (k && art.test(x)) { j++; continue; } if (x[0] === '[' || same(low(x) || x.toLowerCase()) !== want[k]) break; k++; end = j++; } if (k === want.length) l.splice(i, end - i + 1, name); } return l.join(''); };
const nextName = d => { const used = parts(d).map(c => c.raw ?? c.text).join(' '); return `[${[...NAMES].find(n => !used.includes(`[${n}]`)) ?? 'z'}]`; };
const change = (t, f) => { const d = structuredClone(t.draft); f(d); if (JSON.stringify(d) === JSON.stringify(t.draft)) return false; t.draft = d; return true; };
/* The longest runs of words that two texts share. */
function runs(a, b) { const x = tokens(a), y = tokens(b), out = []; for (let i = 0; i < x.length; i++) for (let j = 0; j < y.length; j++) if (big(x[i]) && same(x[i]) === same(y[j]) && !(i && j && big(x[i - 1]) && same(x[i - 1]) === same(y[j - 1]))) { let n = 1; while (i + n < x.length && j + n < y.length && big(x[i + n]) && same(x[i + n]) === same(y[j + n])) n++; out.push(x.slice(i, i + n).join(' ')); } return out; }
const shares = (a, b) => runs(a, b).length > 0;
/* The words in the middle where two sentences of one form differ. */
function middle(a, b) { const x = tokens(a), y = tokens(b), eq = (u, v) => u[0] === '[' ? big(v) : u === v; let i = 0, j = 0; while (i < x.length && i < y.length && eq(x[i], y[i])) i++; while (j < x.length - i && j < y.length - i && eq(x[x.length - 1 - j], y[y.length - 1 - j])) j++; const m = x.slice(i, x.length - j), k = y.slice(i, y.length - j); return i + j > 0 && m.length && k.length && m.length < 4 && k.length < 4 && !m.some(w => w[0] === '[') && m.some(big) ? m.join(' ') : null; }

/* How much thinking the improver spends: stories on which a draft was tried. */
export const COUNT = { n: 0 };
/* Forms of question that come up rarely are looked at together if they begin with the same word. Else most rounds would go to a handful of puzzles. */
const kindIn = (map, p) => { const k = S.kindOf(p); return !HOW.TOGETHER || (map.often?.[k] ?? 0) >= HOW.TOGETHER ? k : low(p.ask).split(' ')[0] + ' …'; };
export const groupsOf = (map, pool) => { const by = new Map(); map.often = {}; for (const p of pool) map.often[S.kindOf(p)] = (map.often[S.kindOf(p)] ?? 0) + 1; for (const p of pool) { const k = kindIn(map, p); (by.get(k) ?? by.set(k, []).get(k)).push(p); } const was = map.seen; map.seen = 2e6; const out = [...by].map(([kind, all]) => { const done = all.map(p => ({ p, th: S.think(map, p, { learning: false }) })); return { kind, all, fails: done.filter(x => !S.isRight(x.th)), good: done.filter(x => S.isRight(x.th)) }; }).filter(g => g.all.length >= 4 && g.fails.length / g.all.length > 0.05); map.seen = was; out.pool = pool; return out; };
const inStory = p => (' ' + low(p.story.join(' ')) + ' ').includes(' ' + low(p.answer) + ' ') || p.story.some(s => shares(low(s), low(p.answer)));
const lines = (t, f) => t.p.story.map((s, i) => [s.trim(), i]).filter(([s]) => f(low(s)) && !t.draft?.source?.includes(s)).reverse();
/* Of the sentences that share a word with a text, mostly the one whose shared word is rarest in the story and then the newest, at times any. */
const near = (t, texts) => { const l = lines(t, s => texts.some(x => shares(s, x))), all = t.p.story.map(low), rare = s => Math.min(...texts.flatMap(x => runs(s, x)).map(w => all.filter(y => shares(y, w)).length)); return t.luck() < 0.4 ? pickOf(t, l)[0] : l.map(([s], i) => [rare(low(s)), i, s]).sort((a, b) => a[0] - b[0] || a[1] - b[1])[0][2]; };
const add = (t, kind, raw) => change(t, d => { d.if.push(cond(kind, raw)); (d.source ??= []).push(raw); });
const newDraft = (t, ifs, then) => { t.draft = { if: ifs.map(r => cond('line', r)), then: { kind: 'answer', text: low(then) }, source: ifs }; return true; };
const pickOf = (t, l) => l[Math.floor(t.luck() * l.length)];
/* Steps that already read this question. */
const readers = t => [...Object.values(t.map.steps), ...(t.map.shelf?.[t.g.kind] ?? [])].filter(s => s.if.every(c => c.kind !== 'question' || S.fit(c.text, low(t.p.ask), {})));
/* The forms of question the map answers well by now, with a blank where the words of the story stand. These are the blocks it can build on. */
function canAsk(map, pool) {
  if (map.blocks?.of === Object.keys(map.steps).length) return map.blocks.list; const by = Map.groupBy(pool, S.kindOf), list = [];
  for (const [, all] of by) { const some = shuffled(all, 3, all.length).slice(0, 30), was = map.seen; map.seen = 2.5e6; const got = some.filter(p => S.isRight(S.think(map, p, { learning: false }))).length / some.length; map.seen = was; if (got < 0.2) continue; const n = new Map(); for (const p of some) { const f = formOf(p); if (f) n.set(f, (n.get(f) ?? 0) + 1); } const top = [...n].sort((a, b) => b[1] - a[1])[0]; if (top) list.push(top[0]); }
  map.blocks = { of: Object.keys(map.steps).length, list }; return list;
}
const formOf = p => { const told = new Set(p.story.flatMap(s => tokens(low(s)).filter(big).map(same))), l = tokens(low(p.ask)).map(w => big(w) && told.has(same(w)) ? '[]' : w), out = l.filter((w, i) => w !== '[]' || l[i - 1] !== '[]').join(' '); return out.split('[]').length === 2 ? out : null; };
/* What it could ask itself here: such a form about something the draft or the question names, and what the map says to it. */
const selves = t => { const key = t.draft.if.map(c => c.raw).join('|'); if (t.selvesFor === key) return t.selvesOf; const out = [], words = new Set([t.p.ask, ...lineConds(t.draft).map(c => c.raw)].flatMap(s => tokens(low(s)).filter(big))), m = { ...t.map, seen: 3.5e6 }; for (const [f, w] of shuffled(t.can.flatMap(f => [...words].map(w => [f, w])), 13, t.me.seen, t.hops.length).slice(0, HOW.ASKS)) { const q = f.replace('[]', w); if (q === low(t.p.ask)) continue; const r = S.askOnce(m, t.p.story, q, 0, [low(t.p.ask)]); if (r && !shares(q, r.text)) out.push({ q, a: r.text }); } t.selvesFor = key; return (t.selvesOf = out); };
const M = (id, name, when, run) => ({ id, name, when, run });
export const MOVES = [
  M('most', 'Look at the questions that fail most', t => !t.g, t => look(t, g => g.fails.length / (1 + tries(t, g)))),
  M('some', 'Look at questions that are right sometimes', t => !t.g && t.groups.some(g => g.good.length), t => look(t, g => (g.good.length ? 1 : 0) - 0.1 * tries(t, g))),
  M('least', 'Look at the questions tried least', t => !t.g, t => look(t, g => -tries(t, g))),
  M('short', 'Take a short story that failed', t => t.g && !t.p, t => take(t, [...t.g.fails].sort((a, b) => a.p.story.join(' ').length - b.p.story.join(' ').length).slice(0, 6))),
  M('any', 'Take any story that failed', t => t.g && !t.p, t => take(t, t.g.fails)),
  M('holds', 'Take the newest sentence that holds the answer', t => t.p && !t.draft && lines(t, s => shares(s, low(t.p.answer))).length, t => newDraft(t, [lines(t, s => shares(s, low(t.p.answer)))[0][0]], t.p.answer)),
  M('holds2', 'Take any sentence that holds the answer', t => t.p && !t.draft && lines(t, s => shares(s, low(t.p.answer))).length > 1, t => newDraft(t, [pickOf(t, lines(t, s => shares(s, low(t.p.answer))))[0]], t.p.answer)),
  M('literal', 'Take the answer as it is', t => t.p && !t.draft, t => newDraft(t, [], t.p.answer)),
  M('known', 'Take a step it has and change it', t => t.p && !t.draft && readers(t).length, t => { t.draft = structuredClone(pickOf(t, readers(t))); delete t.draft.id; t.draft.source = []; return true; }),
  M('ask', 'Add the question', t => t.draft && !t.draft.if.some(c => c.kind === 'question') && t.draft.if.length < 4, t => add(t, 'question', t.p.ask)),
  M('about', 'Add a sentence about what was asked', t => t.draft && t.draft.if.length < 4 && lines(t, s => shares(s, low(t.p.ask))).length, t => add(t, 'line', near(t, [low(t.p.ask)]))),
  M('linked', 'Add a sentence that shares a word with the draft', t => t.draft && t.draft.if.length < 4 && lines(t, s => lineConds(t.draft).some(c => shares(s, c.text))).length, t => add(t, 'line', near(t, lineConds(t.draft).map(c => c.text)))),
  M('self', 'Ask itself something it can already answer', t => HOW.BLOCKS && t.draft && t.draft.if.length < 4 && !t.draft.if.some(c => c.kind === 'self') && (t.can ??= canAsk(t.map, t.pool)).length && selves(t).length, t => { const l = selves(t), told = low(t.p.ask) + ' ' + low(t.p.answer), good = l.filter(x => shares(told, x.a)); return add(t, 'self', (x => x.q + S.SELF_ASK + x.a)(pickOf(t, good.length && t.luck() < 0.7 ? good : l))); }),
  M('shared', 'Put a blank where the parts share a word', t => t.draft && t.draft.if.length, t => change(t, d => { const l = parts(d).map(c => low(c.raw ?? c.text)), all = new Set(l.flatMap((a, i) => l.slice(i + 1).flatMap(b => runs(a, b)))); for (const w of [...all].sort((a, b) => b.length - a.length)) blank(d, w); })),
  M('differ', 'Put a blank where other stories say something else', t => t.draft && t.draft.if.length, t => change(t, d => { const c = pickOf(t, d.if), n = new Map(); for (const { p } of t.g.fails) for (const s of c.kind === 'question' ? [p.ask] : p.story) { const m = middle(c.text, low(s)); if (m) n.set(m, (n.get(m) ?? 0) + 1); } const top = [...n].sort((a, b) => b[1] - a[1])[0]; if (top) blank(d, top[0]); })),
  M('word', 'Put a blank for one more word', t => t.draft && t.draft.if.some(c => tokens(c.text).some(big)), t => change(t, d => blank(d, pickOf(t, d.if.flatMap(c => tokens(c.text).filter(big)))))),
  M('less', 'Leave a sentence out', t => t.draft && t.draft.if.length > 1, t => change(t, d => { d.if.splice(Math.floor(t.luck() * d.if.length), 1); })),
  M('bridge', 'Say it in words that a step can read', t => t.draft && t.draft.then.kind === 'answer' && lineConds(t.draft).length && bridges(t).length, t => { const [c, s] = pickOf(t, bridges(t)); return change(t, d => { d.if = [c]; d.then = { kind: 'line', text: s }; }); }),
  M('count', 'Count what fits', t => canTally(t), t => tallied(t, 'how many')),
  M('list', 'List what fits', t => canTally(t), t => tallied(t, 'every')),
  M('undo', 'Go back to the best draft so far', t => t.draft && t.best && t.best.worth > t.tried.worth, t => { t.draft = structuredClone(t.best.draft); return true; }),
  M('hand', 'Hand it in', t => t.draft && sound(t.draft) && t.best && t.best.worth <= t.tried.worth, t => { t.done = true; return true; })
];
const blank = (d, words) => { const n = nextName(d); for (const c of d.if) { c.raw = put(c.raw, words, n); c.text = low(c.raw); } d.then.text = low(put(d.then.text, words, n)); };
const canTally = t => S.WRITE.notes && t.draft && t.draft.then.kind === 'answer' && !/^(how many|every) /.test(t.draft.then.text) && t.draft.if.some(c => c.kind === 'question') && lineConds(t.draft).some(c => S.blanksOf(c.raw).some(b => !t.draft.if.some(q => q.kind === 'question' && q.raw.includes(b))));
const tallied = (t, how) => change(t, d => { const asked = d.if.filter(c => c.kind === 'question').map(c => c.raw).join(' '); d.then.text = `${how} ${pickOf(t, lineConds(d).flatMap(c => S.blanksOf(c.raw)).filter(b => !asked.includes(b)))}`; });
const tries = (t, g) => t.log.filter(x => x.kind === g.kind).length;
const look = (t, f) => { t.g = [...t.groups].map(g => [f(g) + 1e-3 * t.luck(), g]).sort((a, b) => b[0] - a[0])[0][1]; return true; };
const take = (t, l) => { t.x = pickOf(t, l); t.p = t.x.p; return true; };
/* Where a step reads the question but finds no sentence it can read: its sentence, with what is known from the question and the answer filled in. */
const bridges = t => { const out = []; for (const s of readers(t)) { const q = s.if.find(c => c.kind === 'question'), ls = s.if.filter(c => c.kind === 'line'); if (!q || ls.length !== 1 || s.then.kind !== 'answer') continue; const env = S.fit(q.text, low(t.p.ask), {}); if (S.blanksOf(s.then.text)[0] === s.then.text) env[s.then.text] = low(t.p.answer); for (const c of lineConds(t.draft)) if (!S.fit(ls[0].text, c.text, {})) { const said = ls[0].raw.replace(/\[[^\]]+\]/g, b => env[b] ?? b); if (!/\[/.test(said)) out.push([c, low(said)]); } } return out; };
/* After every move the draft is tried on the other failed stories of this kind: what it earns beyond blind guessing. */
function tryOut(t) {
  const was = t.tried; if (!sound(t.draft)) { t.tried = { worth: 0, right: 0, wrong: 0, fits: 0, of: 0, was: was?.worth ?? 0 }; return; }
  /* A row of steps is tried on all stories of the kind, also those the map gets right. On the failed ones alone a fixed guess looks good. */
  const s = stepOf(t.draft), l = t.chain ? (t.g.some ??= shuffled(t.g.all, 6, t.g.all.length).slice(0, 80)).filter(p => p !== t.p) : (t.g.others ??= shuffled(t.g.fails, 5, t.g.fails.length).map(x => x.p)).filter(p => p !== t.p).slice(0, 60), usual = (t.g.usual ??= S.usualOf(t.g.all)), known = (t.g.known ??= new Map()), chain = t.chain, key = s.id + '|' + t.p.id + (chain ? '|' + chain.map(c => c.id).join('+') : ''); let r = known.get(key);
  if (!r) {
    const line = s.then.kind !== 'answer', m = { ...t.map, seen: 3e6 }, only = chain ? Object.fromEntries([...(S.WRITE.notes ? Object.values(t.map.steps).filter(c => c.then.kind !== 'answer') : []), ...chain, s].map(c => [c.id, c])) : line ? { ...t.map.steps, [s.id]: s } : { [s.id]: s }; r = { worth: 0, right: 0, wrong: 0, fits: 0, of: l.length };
    const before = S.WRITE.notes && line && !chain && (t.g.before ??= new Map(t.g.fails.map(x => [x.p, x.th.answer])));
    COUNT.n += l.length; for (const p of l) { const th = S.think(m, p, { only, learning: false }), ok = S.isRight(th), used = th.hops.some(h => h.id === s.id); if (S.WRITE.notes && line && !chain) { /* A note works through other steps, so what counts is what changes. */ const was = before.get(p), v = x => x === null ? 0 : S.isRight({ answer: x, puzzle: p }) - usual(p, x) - (S.isRight({ answer: x, puzzle: p }) ? 0 : BAR.wrong); if (th.answer === was) continue; r.fits++; if (ok) r.right++; else r.wrong++; r.worth += (v(th.answer) - v(was)) / l.length; continue; } if (!used && !chain) continue; r.fits += used || !!chain; if (ok) r.right++; else if (th.answer !== null) r.wrong++; if (th.answer !== null) r.worth += (ok - usual(p, th.answer) - (ok ? 0 : BAR.wrong)) / l.length; } known.set(key, r);
  }
  t.tried = { ...r, was: was?.worth ?? 0 }; if (r.worth > (t.best?.worth ?? 0.004)) t.best = { draft: structuredClone(t.draft), worth: r.worth, at: t.hops.length };
}
/* How things stand, in plain sentences. The links of the improver hang on these, as those of the first map hang on the words of a question. */
export function stateOf(t) {
  const out = []; if (!t.g) return ['Nothing is picked yet.'];
  if (!t.p) return ['A kind of question is picked.'];
  out.push(t.x.th.answer === null ? 'The map says nothing here.' : 'The map says something wrong here.', inStory(t.p) ? 'The answer stands in the story.' : 'The answer does not stand in the story.');
  const d = t.draft; if (!d) return [...out, 'There is no draft.'];
  out.push(d.if.some(c => c.kind === 'question') ? 'The draft has the question.' : 'The draft has no question.', `The draft has ${['no', 'one', 'two', 'three', 'four'][lineConds(d).length]} sentence${lineConds(d).length === 1 ? '' : 's'}.`, ...(d.if.some(c => c.kind === 'self') ? ['The draft asks itself something.'] : []), d.if.some(c => c.raw.includes('[')) ? 'The draft has blanks.' : 'The draft has no blanks.');
  const r = t.tried; out.push(!r?.fits ? 'The draft fits no other story.' : r.worth < 0.004 ? 'The draft is no better than guessing.' : r.right > 3 * r.wrong ? 'The draft is right wherever it fits.' : 'The draft is better than guessing.'); if (r && t.hops.length && r.worth !== r.was) out.push(r.worth > r.was ? 'The last move made it better.' : 'The last move made it worse.'); return out;
}
const wordsOf = l => [...l, ...Array(l.length).fill(l.join(' '))];
/* One thought of the improver. picks: 'learned', or 'random' for comparison. first: moves that are forced at the start. */
export function* moves(me, map, groups, log, { random = false, advise = null, from = null, start = null, no = 0 } = {}) {
  let n = 0; const t = { me, map, groups, log, pool: groups.pool, hops: [], last: 'start', done: false, thread: [], luck: () => chance(me.seed, 57, me.seen, no, n++), ...(from ? { g: from.g, p: from.p, x: from.x, hops: from.hops.slice(0, 2), thread: from.thread.slice(0, 2), last: from.hops[1].id } : {}), ...(start ? { ...start, p: start.x.p, last: 'known' } : {}) }; if (start) tryOut(t);
  while (!t.done && t.hops.length < HOW.HOPS) {
    const words = wordsOf(stateOf(t)), open = [...MOVES, ...(me.recipes ?? []).map(asMove)].filter(m => !t.skip?.has(m.id) && m.when(t)); if (!open.length) break;
    const extra = advise?.(words, open), o = choose(me, t.last, words, open.map(m => ({ id: m.id, m })), t.hops.length + 100 * no, random, HOW.WANDER), pick = (extra && o.find(x => x.id === extra)) || o[0];
    yield { t, words, open, pick }; if (!pick.m.run(t)) { (t.skip ??= new Set()).add(pick.id); continue; } t.skip = null; if (t.draft) tryOut(t); else t.tried = null;
    t.hops.push({ link: t.last + '>' + pick.id, id: pick.id, words, rested: true, ends: false, advised: !!extra }); t.last = pick.id; t.thread.push({ move: pick.id, name: pick.m.name, about: aboutMove(t, pick.id) });
  }
  t.draft = t.best?.draft ?? null; return t;
}
export const improve = (...a) => { const g = moves(...a); let s; do s = g.next(); while (!s.done); return s.value; };
const aboutMove = (t, id) => ['most', 'some', 'least'].includes(id) ? `“${t.g.fails[0].p.ask}” fails ${t.g.fails.length} of ${t.g.all.length} times.` : ['short', 'any'].includes(id) ? `“${t.p.ask}” The right answer is “${t.p.answer}”, and the map said ${t.x.th.answer === null ? 'nothing' : `“${t.x.th.answer}”`}.` : id === 'again' ? '' : t.draft.if.length ? S.asSentence(t.draft) + (t.tried.fits ? ` Right on ${t.tried.right}, wrong on ${t.tried.wrong} of ${t.tried.of} other stories.` : '') : `The answer is ${t.draft.then.text}.`;
/* What a draft with the steps around it is worth as it stands. */
export const start = (me, map, groups, log, { start }) => { const t = { me, map, groups, log, hops: [], ...start, p: start.x.p }; tryOut(t); return t.tried.worth; };
/* One round: several thoughts about the same story, side by side. The one with the best draft is handed to the judge. Thinking is cheap here, so this is where processing power goes. */
export function round(me, map, groups, log, how = {}) {
  const all = [improve(me, map, groups, log, how)]; for (let no = 1; no < HOW.WIDE; no++) all.push(improve(me, map, groups, log, { ...how, from: all[0], no }));
  const had = map.drafts?.[all[0].g.kind]?.ids ?? [], value = t => t.best ? t.best.worth * HOW.SHORT ** t.best.at - (had.includes(stepOf(t.best.draft).id) ? 1 : 0) : -9; all.sort((a, b) => value(b) - value(a)); return Object.assign(all[0], { rivals: all.slice(1) });
}
/* ===== The improver on itself =====
   A recipe is a row of its own moves that it takes as one. It starts as the way a good thought went. Then the improver changes it: a move out, a move in, or one for another.
   A recipe is judged by its outcome on many failed stories: how good the best draft gets. It stays only if the improver's recipes together get better on stories it was not made from,
   counting every kind of question the same. The judge of the first map's steps knows nothing of recipes and stays as it is. */
export const SELF = { every: 5, stories: 4, most: 8, gain: 1.03, length: 8 };
const BY = Object.fromEntries(MOVES.map(m => [m.id, m])), FIRST = new Set(['holds', 'holds2', 'literal', 'known']), INNER = ['ask', 'about', 'linked', 'shared', 'differ', 'word', 'less', 'bridge', 'self'];
const runMoves = (t, ids) => { let any = false; for (const id of ids) { const m = BY[id]; if (!m.when(t) || !m.run(t)) continue; any = true; if (t.draft) tryOut(t); } return any; };
const asMove = r => (r.move ??= { id: r.id, name: `Recipe ${r.no}`, when: t => t.p && !t.draft && BY[r.moves[0]].when(t), run: t => runMoves(t, r.moves), recipe: r });
export const sayRecipe = r => r.moves.map(id => BY[id].name.toLowerCase()).join(', then ');
/* How good the best draft of a recipe gets on each of these stories. */
export function outcome(me, map, groups, list, moves) { return list.map(({ g, x }, i) => { let n = 0; const t = { me, map, groups: [g], pool: groups.pool, log: [], hops: [], g, x, p: x.p, luck: () => chance(me.seed, 91, i, n++) }; runMoves(t, moves); return t.best?.worth ?? 0; }); }
export function reflect(me, map, groups, won) {
  me.recipes ??= []; me.pool ??= []; me.thoughts ??= []; const luck = (() => { let n = 0; return () => chance(me.seed, 93, me.seen, n++); })(), any = l => l[Math.floor(luck() * l.length)];
  if (won?.best) { const path = won.hops.slice(2, won.best.at + 1).flatMap(h => me.recipes.find(r => r.id === h.id)?.moves ?? [h.id]).filter(id => id !== 'undo' && id !== 'hand'); if (path.length > 1 && FIRST.has(path[0])) me.pool.push({ moves: path.slice(0, SELF.length), kind: won.g.kind }); if (me.pool.length > 40) me.pool.shift(); }
  if (me.seen % SELF.every || !me.pool.length || !groups.length) return null;
  const from = any([...me.pool, ...me.recipes, ...me.recipes]), moves = [...from.moves], how = Math.floor(luck() * 4), at = 1 + Math.floor(luck() * (moves.length - 1)); let what = 'as it went';
  if (how === 1 && moves.length > 2) { what = `without “${BY[moves[at]].name}”`; moves.splice(at, 1); } else if (how === 2 && moves.length < SELF.length) { const id = any(INNER); moves.splice(at + Math.floor(luck() * 2), 0, id); what = `with “${BY[id].name}” added`; } else if (how === 3) { const id = any(INNER); what = `with “${BY[id].name}” for “${BY[moves[at]].name}”`; moves[at] = id; }
  const id = 'r:' + moves.join('+'); if (me.recipes.some(r => r.id === id)) return null;
  const list = groups.filter(g => g.kind !== from.kind || groups.length < 3).flatMap(g => Array.from({ length: SELF.stories }, () => ({ g, x: any(g.fails) }))), top = rs => { const l = rs.map(m => outcome(me, map, groups, list, m)), by = Map.groupBy(list.map((s, i) => [s.g.kind, Math.max(0, ...l.map(o => o[i]))]), x => x[0]); return average([...by.values()].map(v => average(v.map(x => x[1])))); };
  const now = me.recipes.map(r => r.moves), was = top(now), next = top([...now, moves]), note = { moves, what, was, next, kept: next > Math.max(0.01, was * SELF.gain) };
  if (note.kept) { me.recipes.push({ id, no: (me.made = (me.made ?? 0) + 1), moves, kind: from.kind }); for (const r of [...me.recipes].slice(0, -1)) if (me.recipes.length > 1) { const less = me.recipes.filter(z => z !== r); if (top(less.map(z => z.moves)) >= next * (me.recipes.length > SELF.most ? 0.95 : 0.999)) me.recipes = less; } }
  me.thoughts.push(note); return note;
}
/* What it learns: the moves on the way to the best draft of the round were right, fully if the change was kept. The moves of thoughts that got nowhere were wrong, a little,
   because most ideas fail. Each move learns from how things stood when it was made. */
export function learned(me, t, kept, again = false) {
  const seen = me.seen, top = t.best?.worth ?? 0, all = [t, ...(t.rivals ?? [])];
  for (const [r, x] of all.entries()) { const good = x.best && !again && (r === 0 || (r < HOW.TOPS && x.best.worth >= 0.7 * top)), at = good ? x.best.at : -1; x.hops.forEach((h, i) => { if (r && i < 2) return; const ok = i <= at; learn(me, h.words, [{ ...h, part: ok ? (kept ? 1 : HOW.NEW) : HOW.LOST }], ok, !ok); }); }
  me.seen = seen + 1;
}
/* The judge. Copies of the first map, with and without the new steps, practise on the judge's own puzzles and are compared on others of them.
   shelf: harmless steps that were refused before for this kind of question. Small steps often help only together, so the new ones are also tried with them. */
export const BAR = { twice: true, up: 0.025, sure: 2.5, harm: 0.02, shelf: 8, wrong: 0.1, prune: true, practice: 4 };
export function judge(map, draft, kind, gate, seed, shelf = [], again = false) {
  const own = gate.filter(p => kindIn(map, p) === kind), rest = gate.filter(p => kindIn(map, p) !== kind), cut = (l, n) => { const s = shuffled(l, seed, l.length); return [s.slice(0, Math.min(n, s.length >> 1)), s.slice(Math.min(n, s.length >> 1)).slice(0, 1.5 * n)]; }, [a, x] = cut(own, 100), [b, y] = cut(rest, 100), usualX = S.usualOf(x), usualY = S.usualOf(y);
  const run = (steps, less) => { const m = twin(map); if (less) delete m.steps[less]; for (const s of steps) m.steps[s.id] = s; for (let k = 0; k < BAR.practice; k++) for (const p of shuffled([...a, ...b], seed, k)) S.think(m, p); const each = S.worth(m, x, usualX, 3e6, BAR.wrong); return { each, own: average(each), rest: average(S.worth(m, y, usualY, 4e6, BAR.wrong)) }; };
  /* The gain has to stand out from luck: its mean against its spread over the puzzles. */
  const base = run([]), sure = r => { const d = r.each.map((v, i) => v - base.each[i]), m = average(d); return m / Math.sqrt((average(d.map(v => (v - m) ** 2)) + 1e-9) / d.length); }, fine = r => r.own >= BAR.up && r.own - base.own >= BAR.up && sure(r) >= BAR.sure && base.rest - r.rest <= BAR.harm, old = shelf.filter(s => !draft.some(d => d.id === s.id));
  let steps = draft, now = run(draft); const alone = now; if (again === 'look') return { own: now.own, d: now.each.map((v, i) => v - base.each[i]), harm: base.rest - now.rest };
  if (again) return { kept: now.own >= BAR.up && now.own - base.own >= BAR.up && sure(now) >= 2 && base.rest - now.rest <= BAR.harm, up: now.own - base.own, harm: base.rest - now.rest };
  if (old.length) { const r = run([...draft, ...old]); if (r.own > now.own + 0.02 && (fine(r) || !fine(now))) { steps = [...draft, ...old]; now = r; } }
  if (!fine(now)) return { kept: false, up: now.own - base.own, harm: base.rest - now.rest, shelf: base.rest - alone.rest <= BAR.harm && alone.own >= base.own - 0.02 ? draft : [] };
  /* What adds nothing is left out again, and an older step goes if the map is better without it. */
  for (const s of [...steps].reverse()) if (steps.length > 1) { const less = steps.filter(z => z !== s), r = run(less); if (r.own >= now.own && r.rest >= now.rest) { steps = less; now = r; } }
  /* Nor does a condition that adds nothing stay in a step. */
  if (BAR.prune) for (let i = 0; i < steps.length; i++) for (let c = steps[i].if.length - 1; c >= 0 && steps[i].if.length > 1; c--) { const d = { if: steps[i].if.filter((_, k) => k !== c), then: steps[i].then }; if (!sound(d)) continue; const less = stepOf(d); if (map.steps[less.id] || steps.some(z => z.id === less.id)) continue; const l = steps.map((z, k) => k === i ? less : z), r = run(l); if (r.own >= now.own - 0.003 && r.rest >= now.rest - 0.002) { steps = l; now = r; } }
  const drop = []; for (const id of Object.keys(map.steps)) { const r = run(steps, id); if (r.own >= now.own && r.rest >= now.rest && r.own + r.rest > now.own + now.rest + 0.03) { drop.push(id); break; } }
  return { kept: true, up: now.own - base.own, harm: base.rest - now.rest, steps, drop, together: steps.some(s => old.includes(s)) };
}
/* What the judge decided is carried out, and kept on the map: map.shelf by kind of question. */
export function settle(map, t, gate, seed) {
  const kind = t.g.kind, shelf = ((map.shelf ??= {})[kind] ??= []); if (!t.draft) return { kept: false, up: 0, harm: 0 };
  const list = t.chain ?? [stepOf(t.draft)], id = list.map(s => s.id).join('+'), had = ((map.drafts ??= {})[kind] ??= { top: 0, ids: [] }); t.fresh = !had.ids.includes(id) && t.best.worth > had.top; if (had.ids.includes(id) && !(had.shelf !== shelf.length)) return { kept: false, up: 0, harm: 0, again: true };
  had.ids.push(id); if (t.fresh) had.top = t.best.worth; had.shelf = shelf.length; let v = judge(map, list, kind, gate, seed, shelf);
  /* A second look with the puzzles split another way. What was luck the first time rarely wins twice. */
  if (v.kept && BAR.twice) { const w = judge(map, v.steps, kind, gate, seed + 5e5, [], true); if (!w.kept) v = { kept: false, up: w.up, harm: w.harm, shelf: v.steps, luck: true }; }
  if (v.kept) { delete map.drafts[kind]; for (const s of v.steps) map.steps[s.id] = s; for (const id of v.drop) delete map.steps[id]; map.shelf[kind] = shelf.filter(s => !v.steps.includes(s)); } else map.shelf[kind] = [...shelf.filter(s => !v.shelf.some(z => z.id === s.id)), ...v.shelf].slice(-BAR.shelf);
  return v;
}
/* Patience: a harmless step that was refused stays on trial for some rounds. Later drafts of any kind may build on it, and every round one of them is weighed again, on puzzles split
   another way and with the map as it is by then. The evidence adds up, so a small but steady help can prove itself. The bar for staying is not lower: the pooled gain must stand out from luck. */
export function onTrial(map, t, v, gate, round) {
  if (!HOW.PATIENT) return null; const l = (map.trial ??= []);
  if (!v.kept && v.shelf?.length && t.g && !l.some(x => x.step.id === v.shelf[0].id)) l.push({ step: v.shelf[0], kind: t.g.kind, since: round, n: 0, sum: 0, square: 0, looks: 0 });
  map.trial = l.filter(x => !map.steps[x.step.id] && round - x.since < HOW.PATIENT).slice(-12); if (!map.trial.length) return null;
  const x = map.trial[round % map.trial.length], r = judge(map, [x.step], x.kind, gate, 7e5 + round, [], 'look'); for (const d of r.d) { x.n++; x.sum += d; x.square += d * d; } x.looks++;
  const mean = x.sum / x.n, sure = mean / Math.sqrt((x.square / x.n - mean * mean + 1e-9) / x.n); if (r.harm > BAR.harm) { map.trial = map.trial.filter(y => y !== x); return null; }
  if (x.looks < 2 || mean < BAR.up * 0.6 || sure < 3.5 || r.own < BAR.up) return null;
  map.steps[x.step.id] = x.step; map.trial = map.trial.filter(y => y !== x); return { step: x.step, looks: x.looks, waited: round - x.since, up: mean };
}
export const newImprover = seed => newMap(seed);
