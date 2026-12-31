// Practice the map makes up itself, with no new questions: it joins the ends of two stories it knows where they say the same thing,
// works the new story out in the way it trusts, and lets that teach the other ways of getting there.
import { think, lessonsOf, teach } from './map.mjs';

export const DREAM = { nights: 0, many: 1500, sure: 0.5, weight: 0.3 };

const chance = seed => { let s = seed % 2147483647 || 1; return () => (s = (s * 48271) % 2147483647) / 2147483647; };
const pairsOf = facts => facts.flatMap(one => facts.filter(two => one !== two && one[2] === two[0] && one[0] !== two[2]).map(two => [one, two]));

export function dream(map, puzzles, seed = 1) {
  const luck = chance(seed), pairs = puzzles.flatMap(p => pairsOf([...p.facts, [p.ask[0], p.answer, p.ask[1]]])), starts = new Map();
  for (const p of pairs) starts.set(p[0][1], [...(starts.get(p[0][1]) ?? []), p]);
  for (let night = 0; night < DREAM.nights; night++) {
    const lessons = [];
    for (let i = 0; i < DREAM.many; i++) {
      const [one, two] = pairs[Math.floor(luck() * pairs.length)], next = starts.get(two[1]);
      if (!next) continue;
      const [, three] = next[Math.floor(luck() * next.length)];
      const facts = [['A', one[1], 'B'], ['B', two[1], 'C'], ['C', three[1], 'D']], r = think(map, facts, ['A', 'D']);
      if (r.sure > DREAM.sure) for (const [need, word, weight] of lessonsOf(map, { facts, ask: ['A', 'D'], answer: r.answer })) lessons.push([need, word, weight * r.sure * DREAM.weight]);
    }
    for (const l of lessons) teach(map, ...l);
  }
  return map;
}
