// Hide a step, then ask a real language model for a new one, in five ways with the same number of calls.
// node grow.mjs <model.gguf> useful|spare <calls per way> <out.json> [more]   more: the two ways added after the first scored run, for comparison
import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url'; import { writeFileSync } from 'node:fs';
import { HOME, USEFUL, SPARE, dice, space, spots, pickHoles, dot, words, fails } from './space.mjs'; import { SCORES } from './holes.mjs';
export const WAYS = ['plain', 'lucky spot', 'emptiest', 'hole', 'hole, sharpened'], HOLES = 8, MORE = ['told the place', 'a puzzle it fails'];
const list = S => S.ids.map(id => '- ' + S.T[id].text).join('\n');
const system = S => `A thinking machine solves small story puzzles by writing one sentence at a time. Each sentence is a pattern with blanks in square brackets, and it draws one small conclusion from earlier sentences. These are all the patterns it has:\n${list(S)}\n\nYou invent patterns it does not have yet. Reply with one pattern only: one short sentence that would work for many stories, with general blanks such as [X], [thing] or [claim]. It must draw a conclusion that none of the patterns above draw.`;
const between = (S, h) => h.puzzle ? `The machine always gets this puzzle wrong, because a pattern is missing:\n${h.puzzle.story.join(' ')} ${h.puzzle.ask} Right answer: ${h.puzzle.answer}\n` : `Look at these patterns:\n${h.corners.map(id => '- ' + S.T[id].text).join('\n')}\n`;
export const ask = (S, h, draft) => (h ? between(S, h) : '') + (draft ? `A first draft of a new pattern close to these is: ${draft}\nRewrite it so that it is clear, true and useful, and still different from every pattern the machine has.`   : h?.puzzle ? 'Write the new pattern that is missing. It must work for other stories too.' : h ? 'Write a new pattern that is close to all of these and is still missing.' : 'Write a new pattern.');
if (process.argv[1].endsWith('grow.mjs')) {
  const [, , file, set, calls, out, more] = process.argv, n = +calls, hidden = set === 'spare' ? SPARE : set === 'useful' ? USEFUL : set.split(','), SEQ = 6;
  const { getLlama, LlamaCompletion } = await import(pathToFileURL(createRequire(HOME + '/x.js').resolve('node-llama-cpp')));
  const llama = await getLlama({ gpu: false, maxThreads: 4, logLevel: 'error' }), model = await llama.loadModel({ modelPath: `${HOME}/gguf/${file}` }), cx = await model.createContext({ contextSize: 1536, sequences: SEQ, threads: 4 }), results = {}, queue = [...hidden], t0 = Date.now(); let made = 0;
  await Promise.all(Array.from({ length: Math.min(SEQ, hidden.length) }, async () => {
    const c = new LlamaCompletion({ contextSequence: cx.getSequence() });
    for (let hide; (hide = queue.shift());) {
      const S = await space([hide]), all = spots(S), no = hidden.indexOf(hide), rnd = dice(100 + no), known = new Set(S.ids.map(id => words(S.T[id].text).toLowerCase())), r = results[hide] = {};
      const write = async (h, i, draft) => { const text = `<|im_start|>system\n${system(S)}<|im_end|>\n<|im_start|>user\n${ask(S, h, draft)}<|im_end|>\n<|im_start|>assistant\n<think>\n\n</think>\n\n`;
        const said = (await c.generateCompletion(model.tokenize(text, true), { temperature: draft ? .6 : .9, topP: .95, seed: 1000 * no + i + 1, maxTokens: 48, customStopTriggers: ['\n'] })).trim().replace(/^[-"'\s]+|["'\s]+$/g, ''); made++;
        const v = await S.put(said || '-'); return { said, copy: known.has(words(said).toLowerCase()), corners: h?.corners, near: h?.centre ? +dot(v, h.centre).toFixed(3) : null, v }; };
      if (more) {
        /* told the place: the two known steps nearest the hidden one, which only we can know. a puzzle it fails: what the map itself can see. */
        const v = await S.put(S.T[hide].text), h = { corners: S.ids.map(id => [dot(v, S.at[id]), id]).sort((a, b) => b[0] - a[0]).slice(0, 2).map(x => x[1]) }, bad = fails([hide]), n1 = f => bad.filter(p => p.family === f).length, few = bad.sort((a, b) => n1(b.family) - n1(a.family) || a.family.localeCompare(b.family) || a.story.length - b.story.length).slice(0, 4);
        r[MORE[0]] = []; r[MORE[1]] = []; for (let i = 0; i < n; i++) { r[MORE[0]].push(await write(h, i)); if (few.length) r[MORE[1]].push(await write({ puzzle: few[i % few.length] }, i)); }
        for (const way of MORE) for (const x of r[way]) delete x.v; r.puzzles = few.map(p => p.id); writeFileSync(out, JSON.stringify(results)); console.log(hide, Math.round((Date.now() - t0) / 1000) + 's', made, 'calls'); continue;
      }
      const holes = { 'lucky spot': pickHoles(all, () => rnd(), HOLES), emptiest: pickHoles(all, SCORES.open, HOLES), hole: pickHoles(all, SCORES['close corners'], HOLES) };
      for (const way of WAYS.slice(0, 4)) { r[way] = []; for (let i = 0; i < n; i++) r[way].push(await write(holes[way]?.[i % HOLES], i)); }
      /* Sharpening: half the calls make rough drafts, the drafts nearest their spot are rewritten, twice. Same number of calls in all. */
      const w = r['hole, sharpened'] = r.hole.slice(0, n / 2).map(x => ({ ...x, pass: 1 }));
      for (let pass = 2; pass <= 3; pass++) { const best = w.filter(x => !x.copy).sort((a, b) => b.near - a.near).filter((x, i, a) => a.findIndex(y => y.said === x.said) === i).slice(0, 4); for (let i = 0; i < n / 4; i++) { const d = best[i % best.length], h = holes.hole.find(o => o.corners === d.corners); w.push({ ...await write(h, pass * 100 + i, d.said), pass }); } }
      /* How near every proposal is to the nearest of the holes, whichever way it was written. */
      for (const way of WAYS) for (const x of r[way]) { x.hole = +Math.max(...holes.hole.map(h => dot(x.v, h.centre))).toFixed(3); x.step = +Math.max(...S.ids.map(id => dot(x.v, S.at[id]))).toFixed(3); delete x.v; }
      writeFileSync(out, JSON.stringify(results)); console.log(hide, Math.round((Date.now() - t0) / 1000) + 's', made, 'calls');
    }
  }));
  process.exit(0);
}
