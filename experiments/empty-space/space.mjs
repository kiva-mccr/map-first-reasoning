// The space the steps live in: where each step sits by meaning, how the map uses it, and the holes between them.
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
import { engineText } from '../engine-2.16.mjs';
export const HOME = process.env.LAB ?? '/tmp/gs';          // models and scratch files, outside the repository
export const load = (hide = []) => { const at = 'const awake = (map, model) => model ? TO.filter(stepIn)', src = engineText(); if (!src.includes(at)) throw new Error('awake has moved');
  return new Function(src.replace("stepIn = id => SET.steps", "stepIn = id => !HIDE.has(id) && (SET.steps").replace("&& CROWD.has(id));", "&& CROWD.has(id)));").replace('const FIRST = ', `const HIDE = new Set(${JSON.stringify(hide)}), FIRST = `) + '\nreturn { SET, T, TO, TEMPLATES, PRACTICE, HELD, newMap, runPass, solve, isRight, average, awake };')(); };
export const USEFUL = ['runs', 'catches', 'follows', 'carries', 'gets', 'hadit', 'flip', 'rule', 'because', 'ruleout', 'liar', 'trust', 'belongs', 'adds', 'takes'];   // on the shortest right route of some practice puzzle
export const SPARE = ['check', 'need', 'split', 'goal', 'top', 'bottom', 'stays'];                                                                       // never needed there: only used to choose settings
export const words = text => text.replace(/[\[\]]/g, '');

export const dice = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

let extractor;
const cacheFile = HOME + '/vectors.json', cache = existsSync(cacheFile) ? JSON.parse(readFileSync(cacheFile)) : {};
export async function embed(texts, model = 'Xenova/bge-base-en-v1.5') {
  const miss = [...new Set(texts)].filter(t => !cache[model + '|' + t]);
  if (miss.length) {
    const H = await import(pathToFileURL(createRequire(HOME + '/x.js').resolve('@huggingface/transformers'))); H.env.allowRemoteModels = false; H.env.localModelPath = HOME + '/models/';
    extractor ??= {}; extractor[model] ??= await H.pipeline('feature-extraction', model, { dtype: 'q8' });
    for (let i = 0; i < miss.length; i += 32) { const part = miss.slice(i, i + 32), v = (await extractor[model](part, { pooling: model.includes('bge') ? 'cls' : 'mean', normalize: true })).tolist(); part.forEach((t, j) => cache[model + '|' + t] = v[j].map(x => +x.toFixed(5))); }
    writeFileSync(cacheFile, JSON.stringify(cache));
  }
  return texts.map(t => cache[model + '|' + t]);
}
export const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0), unit = a => { const n = Math.sqrt(dot(a, a)) || 1; return a.map(x => x / n); }, mean = vs => vs[0].map((_, i) => vs.reduce((s, v) => s + v[i], 0) / vs.length), minus = (a, b) => a.map((x, i) => x - b[i]);

/* How maps that never had the hidden step use the others: how often each step is in a right thought, and how often two steps are in the same one. */
export function usage(hide, maps = 3, passes = 15) {
  const file = `${HOME}/use/${hide.join('+') || 'none'}.json`; if (existsSync(file)) return JSON.parse(readFileSync(file));
  const E = load(hide), use = {}, both = {};
  for (let s = 0; s < maps; s++) { const m = E.newMap(401 + s); for (let i = 0; i < passes; i++) E.runPass(m, E.PRACTICE).forEach(t => { if (i < passes - 5 || !E.isRight(t)) return; const on = [...new Set(t.hops.map(h => h.link.split('>')[1]))].filter(x => x !== 'answer'); on.forEach(a => { use[a] = (use[a] ?? 0) + 1; on.forEach(b => { if (a < b) both[a + '|' + b] = (both[a + '|' + b] ?? 0) + 1; }); }); }); }
  mkdirSync(HOME + '/use', { recursive: true }); writeFileSync(file, JSON.stringify({ use, both })); return { use, both };
}

/* Practice puzzles that maps without the hidden step nearly always get wrong. Added after the first scored run. */
export function fails(hide, maps = 3, passes = 15) {
  const file = `${HOME}/use/fails-${hide.join('+')}.json`; if (existsSync(file)) return JSON.parse(readFileSync(file));
  const E = load(hide), wrong = {}; for (let s = 0; s < maps; s++) { const m = E.newMap(401 + s); for (let i = 0; i < passes; i++) E.runPass(m, E.PRACTICE).forEach(t => { if (i >= passes - 5 && !E.isRight(t)) wrong[t.puzzle.id] = (wrong[t.puzzle.id] ?? 0) + 1; }); }
  const out = E.PRACTICE.filter(p => (wrong[p.id] ?? 0) >= maps * 5 - 1).map(p => ({ id: p.id, family: p.family, story: p.story.map(s => s[0]), ask: p.ask, answer: p.answer })); writeFileSync(file, JSON.stringify(out)); return out;
}
/* The space without the hidden step. Vectors are taken from the middle of the known steps, so "nearby" means nearby among thinking steps. */
export async function space(hide, { model } = {}) {
  const E = load(), ids = E.TEMPLATES.map(t => t.id).filter(id => !hide.includes(id)), raw = await embed(ids.map(id => words(E.T[id].text)), model), mid = mean(raw);
  const at = Object.fromEntries(ids.map((id, i) => [id, unit(minus(raw[i], mid))])), put = async text => unit(minus((await embed([words(text)], model))[0], mid));
  return { ids, at, mid, put, T: E.T, ...usage(hide) };
}
/* Every spot between two or three steps. open: how far the nearest step is. lobe: whether its corners work together (same thoughts) or are at least used. */
export function spots(S) {
  const ids = S.ids.filter(id => id !== 'similar' && id !== 'use' && id !== 'answer' && id !== 'event'), most = Math.max(...Object.values(S.use)), out = [], used = id => (S.use[id] ?? 0) / most, tie = (a, b) => (S.both[a < b ? a + '|' + b : b + '|' + a] ?? 0) / (Math.min(S.use[a] ?? 0, S.use[b] ?? 0) || 1);
  const add = c => { const centre = unit(mean(c.map(id => S.at[id]))), near = Math.max(...S.ids.map(id => dot(centre, S.at[id]))), pairs = c.flatMap((a, i) => c.slice(i + 1).map(b => [a, b]));
    out.push({ corners: c, centre, open: 1 - near, close: Math.min(...pairs.map(([a, b]) => dot(S.at[a], S.at[b]))), used: Math.min(...c.map(used)), tied: mean(pairs.map(([a, b]) => [tie(a, b)]))[0] }); };
  ids.forEach((a, i) => ids.slice(i + 1).forEach((b, j) => { add([a, b]); ids.slice(i + j + 2).forEach(c => add([a, b, c])); })); return out;
}
/* The other kind of gap, a missing corner: two steps that belong together (b, c) show a direction, and a third (a) has no partner that way. */
export function corners(S) {
  const ids = S.ids.filter(id => id !== 'similar' && id !== 'use' && id !== 'answer' && id !== 'event'), out = [];
  for (const b of ids) for (const c of ids) if (b !== c) { const pair = dot(S.at[b], S.at[c]); if (pair < .3) continue;
    for (const a of ids) if (a !== b && a !== c) { const centre = unit(S.at[a].map((x, i) => x + S.at[b][i] - S.at[c][i])), near = Math.max(...S.ids.map(id => dot(centre, S.at[id]))); out.push({ corners: [a, b, c], like: true, centre, open: 1 - near, close: pair, used: 0, tied: 0 }); } }
  return out;
}
/* The best holes under a score, no two sharing more than one corner. */
export function pickHoles(list, score, n) { const out = []; for (const [, h] of list.map(h => [score(h), h]).sort((a, b) => b[0] - a[0])) { if (out.some(o => o.corners.filter(c => h.corners.includes(c)).length > 1)) continue; out.push(h); if (out.length === n) break; } return out; }
