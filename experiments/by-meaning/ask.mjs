// The other way: ask the language model once which known wording a new line means, and remember its choice. node ask.mjs <model.gguf> dev|test [part/of]
import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url'; import { set } from './lines.mjs';
const home = process.env.MODELS ?? '/tmp/nli', { getLlama, LlamaGrammar, LlamaCompletion } = await import(pathToFileURL(createRequire(home + '/x.js').resolve('node-llama-cpp')));
const SHOW = [['Greta carried off the rope.', ['Greta put down the rope.', 'Greta picked up the rope.'], 2], ['Hugo stared at the rope.', ['Hugo picked up the rope.', 'Hugo put down the rope.'], 0], ['Otto is weaker than Greta.', ['Otto is stronger than Greta.', 'Greta is stronger than Otto.'], 2], ['Hugo dreamt of the mill.', ['Hugo went to the mill.'], 0]];
const q = (l, os) => `Sentence: ${l}\n${os.map((o, i) => `${i + 1}. ${o}`).join('\n')}\n0. None of these`, SYSTEM = 'Which numbered sentence must be true if the first sentence is true, and means the same? If none does, say 0. Reply with the number only.';
export const prompt = (l, os) => [{ role: 'system', content: SYSTEM }, ...SHOW.flatMap(([a, b, n]) => [{ role: 'user', content: q(a, b) }, { role: 'assistant', content: String(n) }]), { role: 'user', content: q(l, os) }];
export async function asker(file, threads = 4) {
  const llama = await getLlama({ gpu: false, maxThreads: threads, logLevel: 'error' }), model = await llama.loadModel({ modelPath: `${home}/gguf/${file}` }), cx = await model.createContext({ contextSize: 1024, threads }), c = new LlamaCompletion({ contextSequence: cx.getSequence() });
  return async (line, os) => { if (!os.length) return null; const g = new LlamaGrammar(llama, { grammar: `root ::= [0-${Math.min(9, os.length)}]` }), text = prompt(line, os).map(m => `<|im_start|>${m.role}\n${m.content}<|im_end|>\n`).join('') + '<|im_start|>assistant\n<think>\n\n</think>\n\n'; return os[+(await c.generateCompletion(model.tokenize(text, true), { temperature: 0, maxTokens: 3, grammar: g })) - 1] ?? null; };
}
if (process.argv[1].endsWith('ask.mjs')) {
  const [, , file, list] = process.argv, ask = await asker(file, 2), seen = new Set(), xs = set(list).filter(x => !seen.has(x.wording) && seen.add(x.wording)), r = { right: 0, wrong: 0, left: 0, fooled: 0, traps: 0 }, t0 = Date.now();
  for (const x of xs) { const said = await ask(x.line, x.options.slice(0, 9).map(o => o.text)); if (x.want) r[said === null ? 'left' : said === x.want ? 'right' : 'wrong']++; else { r.traps++; if (said) r.fooled++; } if (said !== x.want) console.log('  ', x.frame, '|', x.line, '->', said); }
  console.log(file, list, r, Math.round((Date.now() - t0) / xs.length), 'ms each'); process.exit(0);
}
