// StepGame as puzzles (Shi, Zhang and Lipani, 2022, MIT): where things stand to each other, told in many wordings.
import { readFileSync } from 'node:fs';
export const space = (dir, part, hops) => hops.flatMap(k => Object.entries(JSON.parse(readFileSync(`${dir}/sg-${k}-${part}.json`, 'utf8'))).map(([i, r]) => {
  const [, who, whom] = /agent (\w+) to the agent (\w+)/.exec(r.question);
  return { id: `${part}-${k}-${i}`, hops: k, story: r.story.join(' '), ask: [who, whom], question: `Where is ${who} from ${whom}?`, answer: r.label };
}));

/* Wordings that the set itself marks wrongly, or now one way and now the other: “O and Q are horizontal and O is to the right of Q” is marked as O being left of Q.
   Found by reading all 208 wordings of its one-step questions. Questions with one of them are left out. */
const N = '([A-Z])', WRONG = [`${N} and ${N} are parallel, and \\1 (?:is to|on) the right of \\2\\.`, `${N} and ${N} are horizontal and \\1 is to the right of \\2\\.`, `${N} and ${N} are both there with the object \\1 is to the right of object \\2\\.`,
  `${N} is placed at the bottom of ${N}\\.`, `${N} is positioned below ${N} and to the left\\.`, `${N} is to the right and above ${N} at an angle of about 45 degrees\\.`, `${N} is there and ${N} is at the 10 position of a clock face\\.`]
  .map(w => new RegExp(w));
export const fairSpace = p => !WRONG.some(w => w.test(p.story));
