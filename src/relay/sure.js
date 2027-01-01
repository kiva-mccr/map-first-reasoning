/* ---------- how often is it right when it is this sure? ----------
   The sureness of a thought is a product of guesses, so it drops with every step and is only good for choosing the next
   one. This counts instead, on questions the map did not practise on. Only whole answers can be held against a right
   answer, so the count for a thought is that of answers with the same sureness. The same way as on the comparison page,
   experiments/thinking/page/how-sure.mjs. */
const FOLDS = 5;
const GROUP = 40;
const caseOf = (map, p) => {
  const r = think(map, p.facts, p.ask);
  return { id: p.id, sure: r.sure, said: !!r.answer, right: r.answer === p.answer };
};
/* Every solved question once, answered by a map that practised on the other four fifths. */
function* heldOutSteps(solved) {
  const out = [];
  for (let k = 0; k < FOLDS; k++) {
    const steps = yield* practiseSteps(solved.filter((_, i) => i % FOLDS !== k));
    for (const p of solved.filter((_, i) => i % FOLDS === k)) {
      out.push(caseOf({ steps }, p));
      yield;
    }
  }
  return out;
}
/* From cases to a function of sureness: a share, or null where there are too few cases to tell. Groups of about forty in
   order of sureness. A group that did worse than a less sure one is joined with it, as that difference is luck more often
   than not. */
function levels(cases) {
  const all = cases.filter(c => c.said).sort((a, b) => a.sure - b.sure);
  const many = Math.floor(all.length / GROUP);
  const groups = [];
  for (let g = 0; g < many; g++) {
    const part = all.slice(Math.round((g * all.length) / many), Math.round(((g + 1) * all.length) / many));
    groups.push({ from: part[0].sure, n: part.length, right: part.filter(c => c.right).length });
    while (groups.length > 1 && groups.at(-1).right / groups.at(-1).n <= groups.at(-2).right / groups.at(-2).n) {
      const last = groups.pop();
      groups.at(-1).n += last.n;
      groups.at(-1).right += last.right;
    }
  }
  return sure => {
    const g = groups.findLast(x => sure >= x.from);
    return g ? g.right / g.n : null;
  };
}
