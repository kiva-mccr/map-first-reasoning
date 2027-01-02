/* The whole trial, in order. Plain script, needs the other parts before it. Every finished piece is kept under a key, so a
   trial that was stopped goes on where it was, and the map works out the same again from what was kept.
   keep(key, make) gives a kept piece or makes it. big and tiny each take messages and { max, heat } and give a text. */
const SHARE = { rooms: 12, older: 3 };
const TRIES = [0, 0.5, 0.8];
const MANY = { big: 1, tiny: 4 };
const SIDES = [
  ['whole', 'Tiny LLM alone, sees the whole story'],
  ['free', 'Tiny LLM, one sentence at a time, no map'],
  ['taught', 'Map and tiny LLM, before corrections'],
  ['corrected', 'Map and tiny LLM, after corrections'],
  ['large', 'Large LLM alone, sees the whole story']
];

async function lanes(n, list, work) {
  let at = 0;
  await Promise.all(Array.from({ length: n }, async () => {
    while (at < list.length) await work(list[at++]);
  }));
}
/* Practice stories, one of each kind in turn. The first of each kind are for the large LLM to think through, the next ones
   for the map to try. A story is an escape room or one of the older puzzles (group). */
function shares(rooms, share = SHARE) {
  const kinds = new Map();
  for (const r of rooms) if (!r.held) kinds.set(r.family, [...(kinds.get(r.family) ?? []), r]);
  const turn = part => {
    const out = [];
    for (let i = 0; i < Math.max(...Object.values(share)); i++)
      for (const list of kinds.values()) {
        const n = share[list[0].group];
        if (i < n && list[part * n + i]) out.push(list[part * n + i]);
      }
    return out;
  };
  return { think: turn(0), tries: turn(1), test: rooms.filter(r => r.held) };
}

const right = (r, room) => isAnswer(r.answer, room.answer);
/* One story, thought through by the large LLM: up to three tries, and only a run that ends right counts. */
async function thinkThrough(room, used, { big, keep, tell }) {
  for (const [k, heat] of TRIES.entries()) {
    const run = await keep(`think/${room.id}/${k}`, async () => goThrough(room, async s => {
      const t = readThought(await big(thinkRequest(s, used()), { max: 220, heat }));
      tell('see', { who: 'The large LLM', room, state: s, t });
      return t;
    }));
    if (right(run, room)) return { room: room.id, trail: run.trail };
  }
}
const sortRun = async (r, moves, { big, keep }) => (r.trail = await keep(`sort/${r.room}`, async () => readSorted(await big(sortRequest(moves, r.trail), { max: 20 + 8 * r.trail.length }), moves, r.trail)));

/* Steps 1 to 3: the large LLM thinks and sorts, the map learns. */
async function learnFrom(think, llms) {
  const { big, keep, tell } = llms;

  // 1. The large LLM thinks.
  const runs = [];
  // The moves it used most, for it to use again.
  const used = () => {
    const n = {};
    for (const t of runs.flatMap(r => r.trail)) if (t.move) n[t.move] = (n[t.move] ?? 0) + 1;
    return Object.keys(n).sort((a, b) => n[b] - n[a]).slice(0, 14);
  };
  let n = 0;
  tell('think', 0, think.length);
  for (const room of think) {
    const run = await thinkThrough(room, used, llms);
    if (run) runs.push(run);
    tell('think', ++n, think.length, `${runs.length} solved`);
  }
  if (runs.length < 6) throw new Error(`The large LLM solved only ${runs.length} of ${think.length} stories this way, too few to learn from.`);

  // 2. The large LLM sorts. It names kinds of thought, then the kind of each thought.
  tell('sort', 0, runs.length);
  const moves = await keep('kinds', async () => {
    let last = [];
    for (const heat of [...TRIES, 1]) {
      const kinds = readKinds(await big(kindsRequest(runs), { max: 700, heat }));
      if (kinds.length >= 4 && kinds.length <= 14) return kinds;
      if (kinds.length > 14) last = kinds.slice(0, 14);
    }
    if (last.length) return last;
    throw new Error('The large LLM did not give a usable list of moves.');
  });
  n = 0;
  for (const r of runs) {
    await sortRun(r, moves, llms);
    tell('sort', ++n, runs.length);
  }

  // 3. The map learns. First without every fourth run, to see how well it picks in runs it has not learned from.
  const taken = runs.map(r => moments(r.trail));
  const check = agree(teach(newMind(moves), taken.filter((_, i) => i % 4).flat()), taken.filter((_, i) => i % 4 === 0).flat());
  const lessons = taken.flat();
  const mind = teach(newMind(moves), lessons);
  tell('map', { mind, check, lessons });
  return { moves, mind, check, lessons, used };
}

async function runTrial({ rooms, share, big, tiny, keep, tell }) {
  const { think, tries, test } = shares(rooms, share);
  const { mind, check, lessons } = await learnFrom(think, { big, keep, tell });
  const before = structuredClone(mind);
  const start = [...lessons];

  // 4. The map tries rooms it has not seen, with the tiny LLM for the words. The large LLM corrects only the first wrong step.
  const fill = (m, shown) => async (s, name) => readThought(await tiny(fillRequest(m, shown, s, name), { max: 140 }));
  const seen = (who, room) => f => async (s, name) => {
    const t = await f(s, name);
    tell('see', { who, room, state: s, t: { ...t, name } });
    return t;
  };
  let n = 0;
  const score = { first: 0, fixed: 0 };
  tell('tries', 0, tries.length);
  for (const room of tries) {
    const done = await keep(`try/${room.id}`, async () => {
      const ask = seen('The map', room)(fill(mind, lessons));
      let run = await goWithMap(mind, room, ask);
      const first = right(run, room);
      const fixes = [];
      for (let k = 0; k < 3 && !right(run, room); k++) {
        const c = readCorrection(await big(correctRequest(mind, room, run.trail), { max: 260, heat: k ? 0.5 : 0 }), mind, run.trail);
        if (!c) continue;
        const state = run.trail[c.at].state;
        fixes.push({ state, name: c.first.name, thought: c.first.name === READ ? undefined : c.first, was: run.trail[c.at].name });
        tell('fix', { room, was: run.trail[c.at], now: c.first });
        const rest = await goWithMap(mind, room, ask, state, c.first);
        run = { answer: rest.answer, trail: [...run.trail.slice(0, c.at), ...rest.trail] };
      }
      return { first, right: right(run, room), fixes };
    });
    if (done.first) score.first++;
    else if (done.right) {
      score.fixed++;
      // A correction counts three times, and only if the room came out right with it.
      for (const f of done.fixes) lessons.push(f, f, f);
      teach(mind, lessons);
      tell('map', { mind, check, lessons });
    }
    tell('tries', ++n, tries.length, `${score.first} right at once, ${score.fixed} after correction`);
  }

  // 5. The test, on rooms nobody has seen. Nothing is learned here.
  const ways = {
    whole: async room => ({ answer: line(await tiny(wholeRequest(room), { max: 40 }), 'answer') }),
    large: async room => ({ answer: line(await big(wholeRequest(room), { max: 40 }), 'answer') }),
    free: room => goThrough(room, async s => readThought(await tiny(alikeRequest(start, s), { max: 220 }))),
    taught: room => goWithMap(before, room, seen('The map', room)(fill(before, start))),
    corrected: room => goWithMap(mind, room, seen('The map', room)(fill(mind, lessons)))
  };
  const results = {};
  for (const [side] of SIDES) {
    results[side] = {};
    let m = 0;
    tell('test', side, 0, test.length);
    await lanes(side === 'large' ? MANY.big : MANY.tiny, test, async room => {
      const r = await keep(`test/${side}/${room.id}`, () => ways[side](room));
      results[side][room.id] = right(r, room) ? 'right' : room.trap && isAnswer(r.answer, room.trap) ? 'tempting' : r.answer ? 'wrong' : 'none';
      tell('test', side, ++m, test.length, Object.values(results[side]).filter(x => x === 'right').length);
    });
  }
  return { mind, before, check, score, results };
}
