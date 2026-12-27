// The second test: does a map grow a step it needs from the puzzles it fails? Three parts, each saved, so a stopped run goes on where it was.
// node failed.mjs propose|examples <model.gguf> <folder>, node failed.mjs trial <folder> <workers>, node failed.mjs score <folder>
import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url'; import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { HOME, dice, fails, load, words } from './space.mjs'; import { claimOf, engine } from './grown.mjs'; import { fresh } from '../self-improving/fresh.mjs';
export const HIDDEN = ['follows', 'carries', 'gets', 'hadit', 'rule', 'because', 'ruleout', 'liar', 'belongs'], WAYS = ['failed, with answer', 'failed, no answer', 'solved, with answer', 'no puzzle'];
const NEED = { nest: ['follows'], carry: ['carries'], drop: ['carries'], gifts: ['gets'], giver: ['hadit'], most: ['follows'], least: ['flip'], next: ['rule'], cause: ['because'], cups: ['ruleout'], liars: ['liar', 'ruleout', 'trust'], kinds: ['belongs'], count: ['adds', 'takes'], mixCarry: ['carries', 'follows'], mixGift: ['gets', 'carries'], mixLiar: ['liar', 'ruleout', 'follows'] };
const low = s => s.toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim(), get = f => existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : {}, avg = a => a.reduce((x, y) => x + y, 0) / a.length;
/* The kind the map fails most without the step, its four shortest puzzles to show, and four of a kind it never fails. */
export function shown(hide) {
  const E = load(), bad = fails([hide]), n = {}; bad.forEach(p => { n[p.family] = (n[p.family] ?? 0) + 1; }); const kind = Object.keys(n).sort((a, b) => n[b] - n[a] || a.localeCompare(b))[0];
  const four = f => E.PRACTICE.filter(p => p.family === f).sort((a, b) => a.story.length - b.story.length).slice(0, 4), fine = [...new Set(E.PRACTICE.map(p => p.family))].filter(f => !n[f]), rnd = dice(HIDDEN.indexOf(hide) + 51);
  return { kind, failed: four(kind), solved: four(fine[Math.floor(rnd() * fine.length)]) };
}
/* The three most frequent new sentences of a way, whatever way it is. */
export function candidates(list, E, hide) { const known = new Set(E.TEMPLATES.filter(t => t.id !== hide).map(t => low(t.text))), n = new Map(); for (const s of list) { const k = low(s); if (known.has(k) || !/\[[^\]]+\]/.test(s)) continue; const e = n.get(k) ?? { text: s, n: 0 }; e.n++; n.set(k, e); } return [...n.values()].sort((a, b) => b.n - a.n).slice(0, 3).map(x => x.text); }

export async function talker(file) {
  const { getLlama, LlamaCompletion, LlamaGrammar } = await import(pathToFileURL(createRequire(HOME + '/x.js').resolve('node-llama-cpp'))), SEQ = 5;
  const llama = await getLlama({ gpu: false, maxThreads: 4, logLevel: 'error' }), model = await llama.loadModel({ modelPath: `${HOME}/gguf/${file}` }), cx = await model.createContext({ contextSize: 1792, sequences: SEQ, threads: 4 }), seqs = Array.from({ length: SEQ }, () => new LlamaCompletion({ contextSequence: cx.getSequence() }));
  const say = async (c, system, turns, o = {}) => (await c.generateCompletion(model.tokenize(`<|im_start|>system\n${system}<|im_end|>\n` + turns.map(([r, t]) => `<|im_start|>${r}\n${t}<|im_end|>\n`).join('') + '<|im_start|>assistant\n<think>\n\n</think>\n\n', true), { maxTokens: 60, customStopTriggers: ['\n'], temperature: 0, ...o, ...(o.grammar ? { grammar: new LlamaGrammar(llama, { grammar: o.grammar }) } : {}) })).trim();
  const all = async (jobs, f) => { const q = [...jobs]; await Promise.all(seqs.map(async c => { for (let j; (j = q.shift());) await f(c, j); })); }; return { say, all };
}
const puzzleText = p => `${p.story.map(s => s[0]).join(' ')} ${p.ask}`;
export function askNew(E, hide, way, p) {
  const system = `A thinking machine solves small story puzzles by writing one sentence at a time. Each sentence is a pattern with blanks in square brackets, and it draws one small conclusion from earlier sentences. These are all the patterns it has:\n${E.TEMPLATES.filter(t => t.id !== hide).map(t => '- ' + t.text).join('\n')}\n\nYou invent patterns it does not have yet. Reply with one pattern only: one short sentence that would work for many stories, with general blanks such as [X], [thing] or [claim] and no names from a story. It must draw one small conclusion that none of the patterns above draw, not solve a whole puzzle.`;
  const right = `Right answer: ${p?.answer}\n`, user = way === WAYS[0] ? `The machine keeps getting this puzzle wrong, because a pattern is missing:\n${puzzleText(p)} ${right}` : way === WAYS[1] ? `The machine keeps getting this puzzle wrong, because a pattern is missing:\n${puzzleText(p)}\n` : way === WAYS[2] ? `This is a puzzle the machine can already solve:\n${puzzleText(p)} ${right}` : '';
  return [system, [['user', user + 'Write a new pattern that is missing.']]];
}
const FILL = 'You fill in the blanks of a pattern with words copied from numbered lines. First name the lines it uses, then write the pattern with its blanks filled in square brackets. If the pattern does not fit the lines, or would only repeat a line, write NONE.';
const FILLSHOW = [['user', 'Pattern: [X] is left of [Y], so [Y] is right of [X].\n1. The bench is left of the well.\n2. The gate is red.\nQuestion: What is right of the bench?'], ['assistant', 'Lines 1: [the bench] is left of [the well], so [the well] is right of [the bench].'], ['user', 'Pattern: If [X] is asleep and [X] guards [thing], then [thing] is not safe.\n1. Otto guards the gold.\n2. Greta is tired.\n3. Otto is asleep.\nQuestion: What is not safe?'], ['assistant', 'Lines 1, 3: If [otto] is asleep and [otto] guards [the gold], then [the gold] is not safe.'], ['user', 'Pattern: [X] is left of [Y], so [Y] is right of [X].\n1. Greta sings.\n2. The gate is red.\nQuestion: Who sings?'], ['assistant', 'NONE']];
const q = s => '"' + s.replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"', parts = t => t.split(/(\[[^\]]+\])/).filter(Boolean);
export async function workedExamples(say, c, text, puzzles) {
  const out = []; let calls = 0; for (const p of puzzles) {
    const lines = p.story.map(([s, kind]) => ({ text: s.replace(/[.]$/, ''), kind: kind === 'question' ? 'event' : 'fact' })), steps = []; let answer = false;
    for (let go = 0; go < 3 && !answer; go++) {
      const grammar = `root ::= "NONE" | "Lines " n (", " n){0,3} ": " ${parts(text).map(x => x[0] === '[' ? '"[" w "]"' : q(x)).join(' ')}\nn ::= [1-9]\nw ::= [a-zA-Z0-9' ,-]{1,60}`; calls++;
      const said = await say(c, FILL, [...FILLSHOW, ['user', `Pattern: ${text}\n${lines.map((l, i) => `${i + 1}. ${l.text}.`).join('\n')}\nQuestion: ${p.ask}`]], { grammar, maxTokens: 110 }), m = /^Lines ([\d, ]+): (.+)$/.exec(said); if (!m) break;
      const from = [...new Set(m[1].split(', ').map(Number))].filter(n => n <= lines.length), names = parts(text).filter(x => x[0] === '[').map(x => x.slice(1, -1)), got = [...m[2].matchAll(/\[([^\]]+)\]/g)].map(x => x[1].trim()), by = {}; let ok = from.length > 0 && got.length === names.length;
      names.forEach((b, i) => { if (by[b] !== undefined && low(by[b]) !== low(got[i] ?? '')) ok = false; by[b] ??= got[i]; }); const holds = ns => Object.values(by).every(v => ns.some(n => (' ' + low(lines[n - 1].text) + ' ').includes(' ' + low(v) + ' '))); if (!ok || !holds(from)) break;      // only words that stand in the lines it names
      const lean = [...from]; for (const n of from) if (lean.length > 1 && holds(lean.filter(x => x !== n))) lean.splice(lean.indexOf(n), 1);      // the lines without which a blank has no words. The trial tries both ways
      const claim = claimOf(text).replace(/\[([^\]]+)\]/g, (_, b) => by[b]); if (lines.some(l => low(l.text) === low(claim))) break;
      const full = ns => ns.map(n => ({ n, kind: lines[n - 1].kind, text: lines[n - 1].text })); steps.push({ by, from: full(from), lean: full(lean), claim }); lines.push({ text: claim, kind: 'fact' }); answer = (' ' + low(claim) + ' ').includes(' ' + low(p.answer) + ' ');
    }
    if (steps.length) out.push({ puzzle: p.id, steps, answer });
  } return { calls, out };
}
function teachAll(E, map, made, lean) {
  const mem = E.memoryOf(map), xs = []; for (const { puzzle, steps, answer } of made) { const p = E.PRACTICE.find(x => x.id === puzzle), names = E.namesIn(p), ask = E.askShape(p).join(' ');
    steps.forEach((s, i) => { xs.push({ t: 'grown', by: s.by, from: s[lean ? 'lean' : 'from'].map(l => ({ ...l, text: E.low(l.text) })), ask, names }); if (answer && i === steps.length - 1) xs.push({ t: 'answer', by: { thing: p.answer }, from: [{ n: 9, kind: 'fact', text: E.low(s.claim) }], ask, names }); }); }
  E.teach(mem, xs);
}
/* The trial period: copies of a map that practised without the step go on with it and without it. Only practice puzzles that were not shown to the model are looked at. */
const BASE = [701, 702, 703], LAST = [811, 812, 813, 814];
function job({ hide, text, made, held, lean, puzzles = 20260303 }) {
  const off = engine(hide), on = text ? engine(hide, text) : null, kindOf = shown(hide), seen = new Set(kindOf.failed.map(p => p.id)), look = off.PRACTICE.filter(p => !seen.has(p.id)), kinds = [...new Set(look.map(p => p.family))], go = (E, m, n) => { for (let i = 0; i < n; i++) E.runPass(m, E.PRACTICE); return m; };
  const said = new Map(), thread = t => { if (held) for (const l of t.lines) if (l.template === 'grown') { const x = { text: l.sentence, from: l.from.map(n => t.lines.find(y => y.n === n)?.sentence) }; said.set(JSON.stringify(x), x); } return t; };      // the grown thoughts, to be read afterwards
  const by = (E, m, ps) => { const r = {}; ps.forEach((p, i) => { m.puzzlesSeen = 9000 + i; (r[p.family] ??= []).push(+E.isRight(thread(E.solve(m, p, { learning: false })))); }); return r; }, join = rs => rs.reduce((a, r) => { for (const k in r) (a[k] ??= []).push(...r[k]); return a; }, {}), flat = r => avg(Object.values(r).flat());
  const run = (seeds, ps, step, lean) => join(seeds.map(s => { const m = go(off, off.newMap(s), 10); if (step) teachAll(on, m, made, lean); return by(step ? on : off, go(step ? on : off, m, 6), ps); }));
  if (held) { const ps = fresh(puzzles), r = run(LAST, ps, !!text, lean), need = Object.entries(r).filter(([f]) => NEED[f]?.includes(hide)).flatMap(x => x[1]); return { need: avg(need), all: flat(r), said: [...said.values()] }; }
  const a = run(BASE, look, false), tryOut = lean => { const b = run(BASE, look, true, lean), up = Object.fromEntries(kinds.map(k => [k, avg(b[k]) - avg(a[k])])), best = [...kinds].sort((x, y) => up[y] - up[x])[0], all = flat(b) - flat(a); return { up: up[best], best, all, lean, kept: up[best] >= .2 && all > -.02 }; };
  const both = [tryOut(false)]; if (made.some(m => m.steps.some(s => s.lean.length < s.from.length))) both.push(tryOut(true)); return both.sort((x, y) => y.kept - x.kept || y.up - x.up)[0];
}
if (!isMainThread) parentPort.on('message', j => parentPort.postMessage(job(j)));
else if (process.argv[1]?.endsWith('failed.mjs')) {
  const [, , what, a, b] = process.argv, dir = what === 'trial' || what === 'score' ? a : b, file = n => `${dir}/${n}.json`, save = (n, d) => writeFileSync(file(n), JSON.stringify(d)); mkdirSync(dir, { recursive: true });
  const E = load(), said = get(file('said')), made = get(file('made')), res = get(file('trial')), key = (h, t) => h + '|' + low(t), t0 = Date.now(), at = () => Math.round((Date.now() - t0) / 1000) + 's';
  if (what === 'propose') { const { say, all } = await talker(a), N = 8, jobs = HIDDEN.flatMap(h => { const s = shown(h); return WAYS.filter((w, i) => i < +(process.env.ONLY ?? 4) && !said[h]?.[w]).map(w => ({ h, w, ps: w === WAYS[2] ? s.solved : s.failed })); });
    await all(jobs, async (c, { h, w, ps }) => { const out = []; for (let i = 0; i < N; i++) { const [sys, turns] = askNew(E, h, w, ps[i % 4]); out.push((await say(c, sys, turns, { temperature: .9, topP: .95, seed: +(process.env.SEED ?? 7000) + 100 * HIDDEN.indexOf(h) + 10 * WAYS.indexOf(w) + i })).replace(/^[-"'\s]+|["'\s]+$/g, '')); } (said[h] ??= {})[w] = out; save('said', said); console.log(h, '|', w, at()); }); process.exit(0); }
  const cands = HIDDEN.flatMap(h => { const m = new Map(); for (const w of WAYS) for (const t of candidates(said[h]?.[w] ?? [], E, h)) m.set(key(h, t), { h, t }); return [...m.values()]; });
  if (what === 'examples') { const { say, all } = await talker(a); await all(cands.filter(x => !made[key(x.h, x.t)]), async (c, { h, t }) => { made[key(h, t)] = await workedExamples(say, c, t, shown(h).failed.slice(0, 3)); save('made', made); console.log(h, '|', t, '|', made[key(h, t)].out.length, 'puzzles,', made[key(h, t)].calls, 'calls', at()); }); process.exit(0); }
  const pool = (jobs, n, f) => Promise.all(Array.from({ length: n }, () => new Promise(done => { const w = new Worker(new URL(import.meta.url)); let j; const next = () => { j = jobs.shift(); if (!j) { w.terminate(); done(); } else w.postMessage(j); }; w.on('message', r => { f(j, r); next(); }); w.on('error', e => { throw e; }); next(); })));
  if (what === 'trial') { fresh(20260303); HIDDEN.forEach(h => fails([h]));
    for (const { h, t } of cands) if (!made[key(h, t)]?.out.length) res[key(h, t)] = { kept: false, up: 0, why: 'no worked example' };
    await pool(cands.filter(x => !res[key(x.h, x.t)]).map(x => ({ hide: x.h, text: x.t, made: made[key(x.h, x.t)].out })), +b, (j, r) => { res[key(j.hide, j.text)] = r; save('trial', res); });
    /* The best kept step of each way, on puzzles nobody practised. */
    const win = {}; for (const h of HIDDEN) for (const w of WAYS) (win[h] ??= {})[w] = candidates(said[h][w], E, h).filter(t => res[key(h, t)].kept).sort((x, y) => res[key(h, y)].up - res[key(h, x)].up)[0] ?? null;
    const jobs = [...new Set(HIDDEN.flatMap(h => [key(h, '-'), ...WAYS.map(w => key(h, win[h][w] ?? '-'))]))].map(k => { const [h, t] = k.split('|'); return { hide: h, text: t ? cands.find(x => key(x.h, x.t) === k).t : null, made: made[k]?.out, lean: res[k]?.lean, held: true, k }; }), last = {};
    await pool(jobs, +b, (j, r) => { last[j.k] = r; }); save('last', { win, last }); console.log('done', at()); }
  if (what === 'score') { const { win, last } = get(file('last')), margin = d => 1.96 * Math.sqrt(d.reduce((s, x) => s + (x - avg(d)) ** 2, 0) / (d.length - 1) / d.length), pc = x => (100 * x).toFixed(0), at = (h, w, f) => last[key(h, win[h][w] ?? '-')][f], none = (h, f) => last[key(h, '-')][f];
    console.log('no new step'.padEnd(22), 'needs it', pc(avg(HIDDEN.map(h => none(h, 'need')))), 'all', pc(avg(HIDDEN.map(h => none(h, 'all')))));
    for (const w of WAYS) { const d = HIDDEN.map(h => at(h, w, 'need') - none(h, 'need')); console.log(w.padEnd(22), 'needs it', pc(avg(HIDDEN.map(h => at(h, w, 'need')))), 'all', pc(avg(HIDDEN.map(h => at(h, w, 'all')))), `| gain ${pc(avg(d))} ±${pc(margin(d))} | steps kept for ${HIDDEN.filter(h => win[h][w]).length} of ${HIDDEN.length}`); }
    for (const [x, y] of [[0, 3], [0, 2], [0, 1], [1, 3]]) { const d = HIDDEN.map(h => at(h, WAYS[x], 'need') - at(h, WAYS[y], 'need')); console.log(`${WAYS[x]} minus ${WAYS[y]}: ${pc(avg(d))} ±${pc(margin(d))}`); }
    for (const h of HIDDEN) console.log(h.padEnd(8), pc(none(h, 'need')), WAYS.map(w => pc(at(h, w, 'need'))).join('/'), '|', win[h][WAYS[0]] ?? '-'); }
}
