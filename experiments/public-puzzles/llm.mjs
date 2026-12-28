// The LLM outside the browser, on the processor. The library and the model file stay outside the repository, see README.md.
// LLAMA = node-llama-cpp's index.js, GGUF = the model file, ANSWERS = a file that remembers replies, so a run that was cut off catches up quickly.
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
export async function llm({ slots = 16, size = 2560 } = {}) {
  const { getLlama, LlamaCompletion, LlamaGrammar } = await import(process.env.LLAMA), file = process.env.ANSWERS, known = new Map(), waiting = new Map(), stats = { calls: 0, hits: 0, words: 0 };
  if (existsSync(file)) for (const l of readFileSync(file, 'utf8').split('\n')) try { const [k, v] = JSON.parse(l); known.set(k, v); } catch { }
  const llama = await getLlama({ gpu: false, build: 'never', logLevel: 'error' }), model = await llama.loadModel({ modelPath: process.env.GGUF }), ctx = await model.createContext({ contextSize: size, sequences: slots, threads: 4 });
  const slot = Array.from({ length: slots }, () => ({ c: new LlamaCompletion({ contextSequence: ctx.getSequence() }), after: Promise.resolve(), busy: 0, last: '' })), tokens = t => model.tokenize(t).length;
  const form = (ms, think) => ms.map(m => `<|im_start|>${m.role}\n${m.content}<|im_end|>\n`).join('') + '<|im_start|>assistant\n' + (think ? '' : '<think>\n\n</think>\n\n');
  async function fresh(ms, grammar, max, think) {
    const head = JSON.stringify(ms.slice(0, -1)), free = slot.filter(s => !s.busy), s = slot.find(s => s.last === head && !s.busy) ?? free[0] ?? slot.reduce((a, b) => a.busy <= b.busy ? a : b); s.last = head; s.busy++;      // the slot that read this beginning before does not read it again
    const turn = s.after.then(() => s.c.generateCompletion(model.tokenize(form(ms, think), true), { temperature: 0, maxTokens: max, ...(grammar ? { grammar: new LlamaGrammar(llama, { grammar }) } : {}) })); s.after = turn.catch(() => { });
    try { return await turn; } finally { s.busy--; }
  }
  async function ask(ms, grammar, max = 80, think = false) {
    const key = JSON.stringify([ms, grammar ?? '', max, think]); if (known.has(key)) { stats.hits++; return known.get(key); }
    if (!waiting.has(key)) waiting.set(key, fresh(ms, grammar, max, think).then(said => { stats.calls++; stats.words += tokens(said); known.set(key, said); appendFileSync(file, JSON.stringify([key, said]) + '\n'); waiting.delete(key); return said; }));
    return waiting.get(key);
  }
  return { ask, stats, tokens };
}
