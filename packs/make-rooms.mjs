// Writes escape-rooms-1.json: about 200 escape rooms, each told twice and with one right answer. Never edit the JSON by
// hand: node packs/make-rooms.mjs
// held is false for the rooms to practise, "long" for longer ones and "mix" for two kinds in one. A held room never
// teaches a map, so it has no table of worked steps.
import { writeFileSync } from 'node:fs';
import { KINDS } from './rooms/kinds.mjs';
import { answers } from './rooms/play.mjs';
import { stepsFor } from './rooms/steps.mjs';
import { plain, told } from './rooms/told.mjs';

const EACH = { short: 40, long: 20, mix: 10 };
export function makeRooms(seed = 20270102) {
  const rnd = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const pick = (list, n) => {
    const a = [...list];
    return Array.from({ length: n }, () => a.splice(Math.floor(rnd() * a.length), 1)[0]);
  };
  const seen = new Set();
  const rooms = [];
  for (const [family, { sizes, make }] of Object.entries(KINDS))
    for (const [size, list] of Object.entries(sizes))
      for (let i = 0; i < EACH[size];) {
        const n = list[i % list.length];
        const { facts, ask, answer, trap } = make(n, { pick }, Math.floor(i / list.length));
        const story = plain(facts);
        const key = story
          .map(l => l[0])
          .sort()
          .join();
        if (seen.has(key)) continue;
        seen.add(key);
        const right = answers(story, ask);
        if (right.length !== 1 || right[0] !== answer || trap === answer)
          throw new Error(`${family}: played ${right}, meant ${answer}\n${story.map(l => l[0]).join(' ')}`);
        const held = size === 'short' ? false : size;
        const table = held ? [] : stepsFor({ facts, story, ask, answer });
        rooms.push({
          id: `room-${family}-${size}-${++i}`,
          family,
          held,
          size: n,
          story,
          told: told(facts, { pick }),
          ask,
          answer,
          trap,
          table
        });
      }
  return {
    format: 'thought-map-pack',
    name: 'Escape rooms',
    version: 1,
    families: Object.fromEntries(Object.entries(KINDS).map(([k, v]) => [k, v.name])),
    puzzles: rooms
  };
}
if (process.argv[1]?.endsWith('make-rooms.mjs')) {
  const pack = makeRooms();
  writeFileSync(new URL('escape-rooms-1.json', import.meta.url), JSON.stringify(pack));
  const count = held => pack.puzzles.filter(p => p.held === held).length;
  console.log(`${count(false)} rooms to practise, held back: ${count('long')} longer ones and ${count('mix')} mixes`);
}
