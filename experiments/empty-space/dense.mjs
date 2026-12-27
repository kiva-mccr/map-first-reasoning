// Do holes point better when the map holds more steps? The known steps plus some of the 100 other ideas in ideas.txt, spots between two steps. node dense.mjs
import { readFileSync } from 'node:fs'; import { USEFUL, dice, embed, load, words, dot, unit, minus, mean } from './space.mjs';
const E = load(), T = E.TEMPLATES, ideas = readFileSync(new URL('ideas.txt', import.meta.url), 'utf8').trim().split('\n'), N = 8, SETS = 4;
for (const model of ['Xenova/bge-base-en-v1.5', 'Xenova/all-MiniLM-L6-v2']) {
  const own = await embed(T.map(t => words(t.text)), model), other = await embed(ideas.map(words), model); console.log(model);
  for (const extra of [0, 25, 50, 100]) {
    const got = { open: [], close: [], 'open + close': [] }, sim = { luck: [], open: [], close: [], 'open + close': [] };
    for (let s = 0; s < (extra % 100 ? SETS : 1); s++) for (const hide of USEFUL) {
      const rnd = dice(s * 97 + extra), some = other.map(v => [rnd(), v]).sort((a, b) => a[0] - b[0]).slice(0, extra).map(x => x[1]), at = T.findIndex(t => t.id === hide), raw = own.filter((_, i) => i !== at).concat(some), mid = mean(raw), P = raw.map(v => unit(minus(v, mid))), h = unit(minus(own[at], mid));
      const G = P.map(a => P.map(b => dot(a, b))), toH = P.map(a => dot(a, h)), list = [];
      for (let i = 0; i < P.length; i++) for (let j = 0; j < i; j++) { const n = Math.sqrt(2 + 2 * G[i][j]); let near = -1; for (let k = 0; k < P.length; k++) near = Math.max(near, (G[i][k] + G[j][k]) / n); list.push({ open: 1 - near, close: G[i][j], 'open + close': (1 - near) * (1 + G[i][j]), to: (toH[i] + toH[j]) / n }); }
      const best = hs => Math.max(...hs.map(x => x.to)), luck = Array.from({ length: 400 }, () => best(Array.from({ length: N }, () => list[Math.floor(rnd() * list.length)]))); sim.luck.push(luck.sort((a, b) => a - b)[200]);
      for (const k in got) { const v = best([...list].sort((a, b) => b[k] - a[k]).slice(0, N)); got[k].push(luck.filter(x => x < v).length / 400); sim[k].push(v); }
    }
    const m = a => (a.reduce((x, y) => x + y, 0) / a.length).toFixed(2); console.log(`${23 + extra} steps: beats luck`, Object.entries(got).map(([k, v]) => `${k} ${m(v)}`).join(', '), '| closeness', Object.entries(sim).map(([k, v]) => `${k} ${m(v)}`).join(', '));
  }
}
