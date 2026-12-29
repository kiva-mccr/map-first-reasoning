// The whole loop: the improver thinks, the judge decides, the first map practises, and now and then the improver looks at its own thinking.
// Everything it knows can be saved as text, looked at, changed elsewhere and loaded again.
import { average, newMap, shuffled } from './mind.mjs'; import * as S from './story.mjs'; import * as I from './improver.mjs';
/* side: 'random' picks every move by luck, 'learned' learns which moves to make, 'self' also changes its own thinking. pool: puzzles to practise and to learn from.
   gate: puzzles only the judge sees. me: an improver that was trained before. */
export function newLoop({ seed = 1, side = 'self', pool, gate, me = null, map = null, from = {} }) {
  const loop = { seed, side, pool, gate, me: me ?? newMap(seed), map: map ?? newMap(1000 + seed), log: from.log ?? [], round: from.round ?? 0, work: from.work ?? 0 };
  loop.groups = I.groupsOf(loop.map, pool); return loop;
}
export function step(loop) {
  const { me, map, pool, gate, side, seed, log } = loop, random = side === 'random'; if (!loop.groups.length) return null; I.COUNT.n = 0;
  const thought = I.round(me, map, loop.groups, log, { random }), verdict = I.settle(map, thought, gate, 100 * seed + loop.round), kind = thought.g.kind;
  if (!random) I.learned(me, thought, verdict.kept, verdict.again); else me.seen++;
  const self = side === 'self' ? I.reflect(me, map, loop.groups, thought) : null; const late = I.onTrial(map, thought, verdict, gate, loop.round); log.push({ kind, kept: verdict.kept, up: verdict.up }); loop.work += I.COUNT.n;
  if (verdict.kept || late) practise(loop);
  loop.round++; return { round: loop.round, thought, verdict, self, late };
}
/* The first map gets used to what is new. */
export function practise(loop) { for (let k = 0; k < 3; k++) for (const p of shuffled(loop.pool, loop.seed, loop.round, k)) S.think(loop.map, p); loop.groups = I.groupsOf(loop.map, loop.pool); }
export const right = (loop, tests) => average(S.score(loop.map, tests));
const clean = me => ({ ...me, recipes: me.recipes?.map(({ move, ...r }) => r) });
export const save = loop => JSON.stringify({ format: 'map-improves-map', version: 1, seed: loop.seed, side: loop.side, round: loop.round, work: loop.work, how: { ...I.HOW, NOTES: S.WRITE.notes, ...(loop.life && { LIFE: loop.life }) }, log: loop.log, map: loop.map, improver: clean(loop.me) });
export const copyOf = me => structuredClone(clean(me));
