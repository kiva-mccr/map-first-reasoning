// The LLM on the processor. A reply is remembered by its request and its number, so all sides of a comparison meet the same replies.
// LLAMA = node-llama-cpp's index.js, GGUF = the model file, ANSWERS = the file that keeps replies.
import { appendFileSync, existsSync, readFileSync } from 'node:fs'; import { createHash } from 'node:crypto';
export async function llm({ slots = 8, size = 1792 } = {}) {
  const { getLlama, LlamaCompletion, LlamaGrammar } = await import(process.env.LLAMA), file = process.env.ANSWERS, known = new Map(), waiting = new Map(), stats = { calls: 0, hits: 0 };
  if (existsSync(file)) for (const l of readFileSync(file, 'utf8').split('\n')) try { const [k, v] = JSON.parse(l); known.set(k, v); } catch { }
  const llama = await getLlama({ gpu: false, build: 'never', logLevel: 'error' }), model = await llama.loadModel({ modelPath: process.env.GGUF }), ctx = await model.createContext({ contextSize: size, sequences: slots, threads: 4 });
  const slot = Array.from({ length: slots }, () => ({ c: new LlamaCompletion({ contextSequence: ctx.getSequence() }), busy: false, last: '' })), line = [], grammars = new Map();
  const common = (a, b) => { let i = 0; const n = Math.min(a.length, b.length); while (i < n && a[i] === b[i]) i++; return i; };
  async function run({ text, seed, grammar, max }) {
    if (slot.every(s => s.busy)) await new Promise(r => line.push(r));
    const s = slot.filter(s => !s.busy).sort((a, b) => common(b.last, text) - common(a.last, text))[0]; s.busy = true; s.last = text;
    try {
      let g; if (grammar) { if (!grammars.has(grammar)) grammars.set(grammar, new LlamaGrammar(llama, { grammar })); g = grammars.get(grammar); }
      let t = model.tokenize(text, true); if (t.length > size - max - 8) throw new Error('too long: ' + t.length);
      return (await s.c.generateCompletion(t, { temperature: 0.7, topP: 0.95, seed, maxTokens: max, ...(g ? { grammar: g } : {}) })).trim();
    } finally { s.busy = false; line.shift()?.(); }
  }
  async function ask(chat, { grammar, max = 70, turn = 0 } = {}) {
    const text = chat.map(([r, t]) => `<|im_start|>${r}\n${t}<|im_end|>\n`).join('') + '<|im_start|>assistant\n<think>\n\n</think>\n\n', key = createHash('sha1').update(text + '|' + (grammar ? 'g' : '') + max + '|' + turn).digest('base64');
    if (known.has(key)) { stats.hits++; return known.get(key); }
    if (!waiting.has(key)) waiting.set(key, run({ text, seed: 1 + turn, grammar, max }).then(said => { stats.calls++; known.set(key, said); appendFileSync(file, JSON.stringify([key, said]) + '\n'); waiting.delete(key); return said; }));
    return waiting.get(key);
  }
  return { ask, stats };
}
