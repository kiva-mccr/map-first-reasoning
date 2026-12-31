// StepGame as puzzles (Shi, Zhang and Lipani, 2022, MIT): where things stand to each other, told in many wordings.
import { readFileSync } from 'node:fs';
export const space = (dir, part, hops) => hops.flatMap(k => Object.entries(JSON.parse(readFileSync(`${dir}/sg-${k}-${part}.json`, 'utf8'))).map(([i, r]) => {
  const [, who, whom] = /agent (\w+) to the agent (\w+)/.exec(r.question);
  return { id: `${part}-${k}-${i}`, hops: k, story: r.story.join(' '), ask: [who, whom], question: `Where is ${who} from ${whom}?`, answer: r.label };
}));
