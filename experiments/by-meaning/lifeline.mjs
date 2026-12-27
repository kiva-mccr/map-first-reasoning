// Lifeline with a real Qwen3 1.7B on reworded stories: how often is it asked, with and without matching by meaning?
// The map has practised in Solo and knows all practice stories. Then: rounds of reworded practice, asking when stuck, and a score on
// reworded stories it never practised. node lifeline.mjs now|then <seed> <rounds> <threads>
import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url'; import { readFileSync } from 'node:fs';
import { E } from './lines.mjs'; import { KEEP, practice, puzzles, say } from './whole.mjs'; import { mean } from '../self-improving/pool.mjs';
const [, , side, seed, rounds, threads] = process.argv, home = process.env.MODELS ?? '/tmp/nli', { getLlama, LlamaGrammar, LlamaCompletion } = await import(pathToFileURL(createRequire(home + '/x.js').resolve('node-llama-cpp')));
const llama = await getLlama({ gpu: false, maxThreads: +threads, logLevel: 'error' }), model = await llama.loadModel({ modelPath: home + '/gguf/q17.gguf' }), cx = await model.createContext({ contextSize: 1280, sequences: 10, threads: +threads }), seqs = Array.from({ length: 10 }, () => new LlamaCompletion({ contextSequence: cx.getSequence() })), at = new Map(), kept = new Map(), stats = { asked: 0, ms: 0 };
async function ask(messages, grammar, max = 80) {
  const key = JSON.stringify([messages, grammar]); if (kept.has(key)) return kept.get(key); const head = JSON.stringify(messages.slice(0, -1)), t = Date.now(); if (!at.has(head)) at.set(head, seqs[at.size % 10]);
  const text = messages.map(m => `<|im_start|>${m.role}\n${m.content}<|im_end|>\n`).join('') + '<|im_start|>assistant\n<think>\n\n</think>\n\n', out = await at.get(head).generateCompletion(model.tokenize(text, true), { temperature: 0, maxTokens: max, ...(grammar && { grammar: new LlamaGrammar(llama, { grammar }) }) });
  stats.asked++; stats.ms += Date.now() - t; kept.set(key, out); return out;
}
const lines = JSON.parse(readFileSync(KEEP)), turn = p => say(p, lines[p.id][side], '-' + side), calls = t => t.asks.reduce((n, a) => n + a.requests, 0), row = l => ({ right: +mean(l.map(t => +E.isRight(t.first ?? t))).toFixed(3), calls: +mean(l.map(calls)).toFixed(2) }), t0 = Date.now();
E.SET.fill = 'memory'; const map = E.newMap(+seed), how = { help: true, helper: 'q' }; E.MEM.teach(E.MEM.memoryOf(map), E.PRACTICE.flatMap(E.MEM.examplesFrom)); for (let i = 0; i < 15; i++) E.runPass(map, E.PRACTICE);
const kinds = new Set(practice().map(p => p.family)), held = E.shuffled(puzzles().filter(p => kinds.has(p.family)), 7, 0).map(turn);
const test = async () => { const c = structuredClone({ ...map, templates: [] }), r = []; for (const p of held) r.push(await E.later(E.solveSteps(c, p, { ...how, learning: false }), ask)); return row(r); };
const show = (round, r) => console.log(JSON.stringify({ side, seed: +seed, round, ...r, asked: stats.asked, 'ms each': Math.round(stats.ms / (stats.asked || 1)), s: Math.round((Date.now() - t0) / 1000) }));
show(0, { fresh: await test(), of: held.length });
for (let i = 1; i <= +rounds; i++) { const r = []; for (const p of E.shuffled(practice(), +seed, 100 + i)) r.push(await E.later(E.solveSteps(map, turn(p), how), ask)); show(i, { practised: row(r), fresh: await test() }); }
process.exit(0);
