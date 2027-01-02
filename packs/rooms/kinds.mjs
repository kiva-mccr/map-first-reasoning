// How a room is made, kind by kind. A room is a list of facts, a question, the right answer and the tempting wrong one.
// Nothing here is trusted: play.mjs works the answer out again from the finished sentences.
import { ACTS, ASIDE, CARRIED, JUNK, KEYS, LOCKED, ONCE, PEOPLE, ROOMS, SPOTS, TOOLS } from './words.mjs';

const opens = (a, b) => ({ t: 'opens', a, b });
const inside = (a, b) => ({ t: 'in', a, b });
const lies = (a, b) => ({ t: 'on', a, b });
const must = (a, b) => ({ t: 'must', a, b });
const once = (a, b) => ({ t: 'once', a, b });
const put = (who, a, b) => ({ t: 'put', who, a, b });
const took = (who, a) => ({ t: 'took', who, a });
const went = (who, b) => ({ t: 'went', who, b });
const EXIT = 'the door';

/* One thing opens a box, in it is a key, that opens the next box, and the last key opens the door. Beside it stands a
   box of junk with an opener of its own, the trap. Either can be a tool or a key, so that gives nothing away. */
function boxes(n, { pick }) {
  const keys = pick(KEYS, n + 2);
  const tools = pick(TOOLS, 2);
  const [first, trap] = [0, 1].map(i => pick([tools[i], keys[i]], 1)[0]);
  const openers = [first, ...keys.slice(2)];
  const locked = pick(LOCKED, n + 1);
  const way = openers.flatMap((o, i) =>
    i < n ? [opens(o, locked[i]), inside(openers[i + 1], locked[i])] : [opens(o, EXIT)]
  );
  const aside = [opens(trap, locked[n]), inside(pick(JUNK, 1)[0], locked[n])];
  return { first, trap, facts: [...way, ...aside] };
}
/* Lists of happenings put together by luck. Each keeps its own order, and nothing is carried off before it was filled. */
function mingle(lists, { pick }) {
  const left = lists.map(l => [...l]);
  const out = [];
  const filled = x => !left.some(l => l.some(f => f.t === 'put' && f.b === x));
  while (left.some(l => l.length)) {
    const can = left.filter(l => l.length && (l[0].t !== 'took' || filled(l[0].a)));
    out.push(pick(can, 1)[0].shift());
  }
  return out;
}

export const KINDS = {
  opens: {
    name: 'What opens what',
    sizes: { short: [1, 2], long: [3, 4] },
    make(n, luck) {
      const { pick } = luck;
      const { first, trap, facts } = boxes(n, luck);
      const [s1, s2] = pick(SPOTS, 2);
      const all = [...facts, lies(first, s1), lies(trap, s2)];
      return { facts: pick(all, all.length), ask: 'Which thing lying in the open gets you out?', answer: first, trap };
    }
  },
  now: {
    name: 'Where it is now',
    sizes: { short: [1, 2], long: [3, 4] },
    make(n, luck, i) {
      const { pick } = luck;
      const [x] = pick(KEYS, 1);
      const [a, b, c] = pick(PEOPLE, 3);
      const [j, k, l] = pick(CARRIED, 3);
      const [r1, r2, r3, r4] = pick(ROOMS, 4);
      const ask = `Which room is ${x} in now?`;
      const [fill, trips, other] = {
        1: [[j], [r3, r2], [took(c, k), went(c, r1)]], // carried along twice, and somebody else carries something empty
        2: [[k, j], [r2], [took(c, k), went(c, r1)]], // out of one thing and into another, and both are carried off
        3: [
          [k, j],
          [r3, r2],
          [took(c, k), went(c, r1), went(c, r4)]
        ],
        4: [
          [l, k, j],
          [r3, r2],
          [took(c, k), went(c, r1)]
        ]
      }[n];
      const trap = n === 3 ? r4 : r1;
      const lists = [fill.map(y => put(a, x, y)), [took(b, j), ...trips.map(r => went(b, r))], other];
      // the right room comes last in half of the stories, so that its place gives nothing away
      const late = i % 2 === 0;
      let facts = mingle(lists, luck);
      while ((facts.findLast(f => f.t === 'went').b === r2) !== late) facts = mingle(lists, luck);
      return { facts, ask, answer: r2, trap };
    }
  },
  first: {
    name: 'What has to come first',
    sizes: { short: [1, 2], long: [3, 4] },
    make(n, { pick }) {
      const [[stop, ends]] = pick(ONCE, 1);
      const [need, trap] = pick(ends, 2);
      const way = ['open the door', ...pick(ACTS, n), need];
      const [aside] = pick(ASIDE, 1);
      const facts = [
        ...way.slice(1).map((to, i) => must(way[i], to)),
        must(way[n], stop), // without it nobody would have to do what can't be undone
        must(aside, trap),
        once(stop, need),
        once(stop, trap)
      ];
      return { facts: pick(facts, facts.length), ask: `What must you do before you ${stop}?`, answer: need, trap };
    }
  },
  /* The two mixes. They are never practised. */
  opensNow: {
    name: 'Mix: what opens it, and where that is now',
    sizes: { mix: [1] },
    make(n, luck) {
      const { pick } = luck;
      const { first, trap, facts } = boxes(n, luck);
      const [a, b, c] = pick(PEOPLE, 3);
      const [j, k] = pick(CARRIED, 2);
      const [r1, r2] = pick(ROOMS, 2);
      const ways = pick(
        [
          [took(b, j), went(b, r1)],
          [took(c, k), went(c, r2)]
        ],
        2
      ).flat();
      return {
        facts: [...pick(facts, facts.length), ...pick([put(a, first, j), put(a, trap, k)], 2), ...ways],
        ask: 'Which room must you go to first to get out?',
        answer: r1,
        trap: r2
      };
    }
  },
  opensFirst: {
    name: 'Mix: what opens it, and what has to come first',
    sizes: { mix: [1, 2] },
    make(n, luck) {
      const { pick } = luck;
      const { first, trap, facts } = boxes(n, luck);
      const [[stop]] = pick(ONCE, 1);
      const all = [...facts, must('open the door', stop), once(stop, `get ${first}`), once(stop, `get ${trap}`)];
      return { facts: pick(all, all.length), ask: `What must you get before you ${stop}?`, answer: first, trap };
    }
  }
};
