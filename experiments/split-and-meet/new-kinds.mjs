// Five new kinds of question, told over bAbI's own stories (and new routes). The four ways in ways.mjs can answer the last, and not the first four.
import { chance, shuffled } from '../improver/mind.mjs';

const DIRS = { north: [0, 1], south: [0, -1], east: [1, 0], west: [-1, 0] };
const TURN = { north: 'south', south: 'north', east: 'west', west: 'east' };
const WORDS = 'none one two three four five six'.split(' ');
/* Routes in bAbI's wording: a walk over a grid that doesn't cross itself, told in any order, and one room beside it. */
export function routes(steps, n, seed = 0) {
  const out = [];
  for (let k = 0; out.length < n; k++) {
    let c = 0;
    const luck = () => chance(8800 + steps, k, c++, seed);
    const rooms = shuffled(['office', 'hallway', 'bathroom', 'kitchen', 'garden', 'bedroom'], 8900 + steps, k, seed);
    const at = [[0, 0]];
    const story = [];
    const free = q => !at.some(z => z[0] === q[0] && z[1] === q[1]);
    const add = (i, j) => {
      const d = shuffled(Object.keys(DIRS), 9000 + steps, k, c++, seed).find(d => free([at[i][0] + DIRS[d][0], at[i][1] + DIRS[d][1]]));
      if (!d) return false;
      at.push([at[i][0] + DIRS[d][0], at[i][1] + DIRS[d][1]]);
      story.push(luck() < 0.5 ? `The ${rooms[j]} is ${d} of the ${rooms[i]}.` : `The ${rooms[i]} is ${TURN[d]} of the ${rooms[j]}.`);
      return d;
    };
    const way = [];
    for (let i = 0; i < steps; i++) way.push(add(i, i + 1));
    if (way.includes(false) || !add(steps > 1 ? 1 : 0, steps + 1)) continue;
    out.push({ id: `route${steps}-${seed}-${k}`, rooms, story: shuffled(story, 9100, k, seed), ask: `How do you go from the ${rooms[0]} to the ${rooms[steps]}?`, answer: way.join(' ') });
  }
  return out;
}

/* Where everybody, and everything carried, was one after the other. */
function follow(story) {
  const at = {};
  const holder = {};
  const rows = {};
  const move = (x, room) => {
    if (room && (rows[x] ??= []).at(-1) !== room) rows[x].push(room);
  };
  for (const s of story) {
    const go = /^(\w+) (?:went back|went|moved|journeyed|travelled) to the (\w+)/.exec(s);
    const take = /^(\w+) (?:picked up|got|took|grabbed) the (\w+)/.exec(s);
    const drop = /^(\w+) (?:dropped|put down|left|discarded) the (\w+)/.exec(s);
    if (go) {
      at[go[1]] = go[2];
      move(go[1], go[2]);
      for (const o in holder) if (holder[o] === go[1]) move(o, go[2]);
    } else if (take) {
      holder[take[2]] = take[1];
      move(take[2], at[take[1]]);
    } else if (drop) delete holder[drop[2]];
    else return null;
  }
  return { people: Object.keys(at), things: Object.keys(rows).filter(x => !(x in at)), rows };
}
const NAMES = ['Where did somebody go next', 'How many rooms', 'Where at first', 'How many steps', 'Where was a thing after'];
export const NEW = Object.fromEntries(NAMES.map((n, i) => [21 + i, n]));

/* stories: puzzles of kinds 2 and 3. n: how many of each new kind. */
export function newKinds(stories, n, seed) {
  const out = [];
  const add = (task, k, story, ask, answer) => out.push({ id: `new${task}-${seed}-${k}`, task, story, ask, answer });
  for (const task of [21, 22, 23, 25]) {
    let had = 0;
    for (const [k, p] of shuffled(stories, 77, task, seed).entries()) {
      const f = had < n && follow(p.story);
      if (!f) continue;
      const any = l => l[Math.floor(chance(78, task, k, seed) * l.length)];
      const who = any((task === 25 ? f.things : f.people).filter(x => f.rows[x].length > 1));
      if (!who) continue;
      const row = f.rows[who];
      if (task === 22) add(task, k, p.story, `How many rooms was ${who} in?`, WORDS[new Set(row).size]);
      else if (task === 23) add(task, k, p.story, `Where was ${who} at first?`, row[0]);
      else {
        const y = any([...new Set(row)].filter(r => row.lastIndexOf(r) < row.length - 1));
        if (!y) continue;
        add(task, k, p.story, task === 21 ? `Where did ${who} go after the ${y}?` : `Where was the ${who} after the ${y}?`, row[row.lastIndexOf(y) + 1]);
      }
      had++;
    }
  }
  for (const steps of [1, 2, 3, 4])
    for (const [k, r] of routes(steps, Math.ceil(n / 4), 50 + seed).entries()) add(24, steps + '-' + k, r.story, `How many steps is it from the ${r.rooms[0]} to the ${r.rooms[steps]}?`, WORDS[steps]);
  return out;
}
