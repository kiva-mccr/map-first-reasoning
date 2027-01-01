/* How often is the map right when it is this sure? The sureness of a thought is a product of guesses, so it drops with every step
   and is only good for choosing the next one. This counts instead, on questions the map did not practise on. Only whole answers
   can be held against a right answer, so the count for a thought is that of answers with the same sureness. */
import { practise, think } from '../map.mjs';

export const FOLDS = 5, GROUP = 40;

export const caseOf = (map, p) => { const r = think(map, p.facts, p.ask); return { p, sure: r.sure, said: !!r.answer, right: r.answer === p.answer }; };
/* Every practised story once, answered by a map that practised on the other four fifths. rest() lets the page breathe. */
export async function heldOut(stories, rest = async () => {}) {
  const out = [];
  for (let k = 0; k < FOLDS; k++) {
    const map = practise(stories.filter((_, i) => i % FOLDS !== k));
    out.push(...stories.filter((_, i) => i % FOLDS === k).map(p => caseOf(map, p)));
    await rest();
  }
  return out;
}
export const shareRight = cases => (100 * cases.filter(c => c.right).length) / cases.length;

/* From cases to a function of sureness: { share, n }, or null where there are too few cases to tell. Groups of about forty in
   order of sureness. A group that did worse than a less sure one is joined with it, as that difference is luck more often than not. */
export function levels(cases) {
  const all = cases.filter(c => c.said).sort((a, b) => a.sure - b.sure), groups = [], many = Math.floor(all.length / GROUP);
  for (let g = 0; g < many; g++) {
    const part = all.slice(Math.round((g * all.length) / many), Math.round(((g + 1) * all.length) / many));
    groups.push({ from: part[0].sure, n: part.length, right: part.filter(c => c.right).length });
    while (groups.length > 1 && groups.at(-1).right / groups.at(-1).n <= groups.at(-2).right / groups.at(-2).n) {
      const last = groups.pop(), before = groups.at(-1);
      before.n += last.n; before.right += last.right;
    }
  }
  return sure => { const g = groups.findLast(x => sure >= x.from); return g ? { share: (100 * g.right) / g.n, n: g.n } : null; };
}
