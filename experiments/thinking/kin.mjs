// CLUTRR as puzzles (Sinha and others, 2019, CC BY-NC 4.0): stories put together from sentences that people wrote about a family.
// `true` facts are the set's own, for trying the map without any reading.
import { readFileSync } from 'node:fs';
const list = t => JSON.parse(t.replace(/\(/g, '[').replace(/\)/g, ']').replace(/'/g, '"'));
export function kin(dir, part) {
  return JSON.parse(readFileSync(`${dir}/v1-${part}.json`, 'utf8')).map(r => {
    const names = r.genders.split(',').map(x => x.split(':')[0]), words = list(r.edge_types), [of, who] = list(r.query);
    return { id: r.id, hops: words.length, story: r.story.replace(/[[\]]/g, ''), marked: r.story, ask: [who, of], question: `How is ${who} related to ${of}?`, answer: r.target_text,
      true: list(r.story_edges).map(([a, b], i) => [names[b], words[i], names[a]]) };
  });
}
/* A second set made the same way, with other stories. It has no facts of its own, so it is only for the last test. */
const WORDS = 'aunt brother daughter daughter-in-law father father-in-law granddaughter grandfather grandmother grandson mother mother-in-law nephew niece sister son son-in-law uncle'.split(' ');
export const kinLast = dir => JSON.parse(readFileSync(`${dir}/clutrr-test.json`, 'utf8')).map((r, i) => ({ id: 'last-' + i, hops: r.hops, story: r.story, ask: [r.tail, r.head], question: `How is ${r.tail} related to ${r.head}?`, answer: WORDS[r.label] }));

/* Some of the set's sentences say the opposite of the fact they stand for: “X took his son Y out for pizza” is marked as Y being X's father.
   Every question with such a sentence has a wrong right answer, for a map and an LLM alike, so it is left out.
   They are found by comparing sentences such as “X … his son Y” with the set's own facts. */
const up = ['father', 'mother'], down = ['son', 'daughter'], old = ['grandfather', 'grandmother'], young = ['grandson', 'granddaughter'], side = ['brother', 'sister'], small = ['nephew', 'niece'];
const BACK = { son: up, daughter: up, father: down, mother: down, brother: side, sister: side, husband: ['wife'], wife: ['husband'], uncle: small, aunt: small, grandfather: young, grandmother: young, grandson: old, granddaughter: old };
const SAYS = new RegExp(`\\[([^\\]]+)\\] (?:[a-z'-]+ ){0,6}?(?:his|her) (?:[a-z]+ )?(${Object.keys(BACK).join('|')}),? \\[([^\\]]+)\\]`, 'g');
export function faulty(puzzles) {
  const out = new Map();
  for (const p of puzzles) {
    const fact = new Map(p.true.map(([a, w, b]) => [a + '|' + b, w]));
    for (const s of p.marked.split(/(?<=[.!?])\s+/)) for (const [, a, word, b] of s.matchAll(SAYS)) {
      const same = fact.get(b + '|' + a), back = fact.get(a + '|' + b);
      if ((same && same !== word) || (back && !BACK[word].includes(back))) out.set(s, [a, b]);
    }
  }
  return new Set([...out.keys()].map(s => blank(s)));
}
const blank = s => s.replace(/\[[^\]]+\]/g, '_');
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/* Is this question free of them? */
export function fair(data) {
  const all = [...faulty([...kin(data, 'test'), ...kin(data, 'train')])].map(s => new RegExp(esc(s).split('_').join("[A-Z][A-Za-z]+")));
  return p => !all.some(r => r.test(p.story));
}
