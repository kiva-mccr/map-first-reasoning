/* ===== Fixes =====
   A fix is one sentence: "[step] keeps failing when [situation], so [change]." Any map may carry a list of them, the thinking map and the
   improver map alike. It never touches what was learned, so taking it out again undoes it completely. */
const CHANGE = { 'hold it back': .5, 'try it first': 1.8 };
const leftOver = th => { const used = new Set(th.lines.flatMap(l => l.from ?? l.fillers.map(f => f.line))); return th.lines.some(l => !l.template && !l.asks && !used.has(l.n)); };
const SITUATION = { always: () => true, after: (th, x) => th.last === x, word: (th, x) => askWords(th.puzzle).includes(x), unused: th => leftOver(th), early: th => th.hops.length < 3 };
const fixPull = (map, th, id) => { let f = 1; for (const x of map.fixes ?? []) if (x.step === id && SITUATION[x.when](th, x.of)) f *= CHANGE[x.change]; return f; };
