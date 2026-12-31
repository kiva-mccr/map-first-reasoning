// Talks to a llama.cpp server (llama-server) on this machine, many requests at once. PORT says where, ANSWERS is a file that remembers replies.
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
export function llm(slots = 8) {
  const file = process.env.ANSWERS, port = process.env.PORT ?? 8090, known = new Map(), line = [], stats = { calls: 0, words: 0, cut: 0 };
  if (existsSync(file)) for (const l of readFileSync(file, 'utf8').split('\n')) try { const [k, v] = JSON.parse(l); known.set(k, v); } catch { }
  const form = (ms, think) => ms.map(m => `<|im_start|>${m.role}\n${m.content}<|im_end|>\n`).join('') + '<|im_start|>assistant\n' + (think ? '' : '<think>\n\n</think>\n\n');
  let busy = 0;
  async function turn(work) { if (busy >= slots) await new Promise(go => line.push(go)); busy++; try { return await work(); } finally { busy--; line.shift()?.(); } }
  async function ask(ms, grammar = '', max = 80, think = false, slot = -1) {
    const key = JSON.stringify([ms, grammar, max, think]); if (known.has(key)) return known.get(key);
    const r = await turn(async () => {
      const reply = await fetch(`http://127.0.0.1:${port}/completion`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ prompt: form(ms, think), stream: true, temperature: 0, n_predict: max, cache_prompt: true, id_slot: slot, stop: ['<|im_end|>'], ...(grammar ? { grammar } : {}) }) });
      if (!reply.ok) throw new Error(`${reply.status} ${(await reply.text()).slice(0, 300)}`);
      // Word by word, because a reply that says nothing for five minutes is given up.
      const parts = (await reply.text()).split('\n').filter(l => l.startsWith('data: ')).map(l => JSON.parse(l.slice(6)));
      return { content: parts.map(p => p.content).join(''), tokens_predicted: parts.at(-1).tokens_predicted };
    });
    stats.calls++; stats.words += r.tokens_predicted; if (r.tokens_predicted >= max) stats.cut++;
    known.set(key, r.content); appendFileSync(file, JSON.stringify([key, r.content]) + '\n'); return r.content;
  }
  return { ask, stats };
}
