/* The whole trial, in order. Plain script, needs the other parts before it. Every finished piece is kept under a key, so a
   trial that was stopped goes on where it was, and the map works out the same again from what was kept.
   keep(key, make) gives a kept piece or makes it. big and tiny each take messages and { max, heat } and give a text. */
const SHARE = { think: 20, tries: 20 };
const TRIES = [0, 0.5, 0.8];
const MANY = { big: 1, tiny: 4 };
const FAMILIES = ['opens', 'now', 'first'];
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
/* Practice rooms, one of each kind in turn. The first share is for the large LLM to think through, the next for the map to try. */
function shares(rooms, share = SHARE) {
  const of = f => rooms.filter(r => !r.held && r.family === f);
  const turn = (a, b) => Array.from({ length: b - a }, (_, i) => FAMILIES.map(f => of(f)[a + i])).flat().filter(Boolean);
  return { think: turn(0, share.think), tries: turn(share.think, share.think + share.tries), test: rooms.filter(r => r.held) };
}

async function runTrial({ rooms, share, big, tiny, keep, tell }) {
  const { think, tries, test } = shares(rooms, share);
  const right = (r, room) => isAnswer(r.answer, room.answer);

  // 1. The large LLM thinks. Up to three tries a room, and only a run that ends right is kept.
  const runs = [];
  let n = 0;
  tell('think', 0, think.length);
  for (const room of think) {
    for (const [k, heat] of TRIES.entries()) {
      const run = await keep(`think/${room.id}/${k}`, async () => goThrough(room, async s => {
        const t = readThought(await big(thinkRequest(s), { max: 220, heat }));
        tell('see', { who: 'The large LLM', room, state: s, t });
        return t;
      }));
      if (!right(run, room)) continue;
      runs.push({ room: room.id, trail: run.trail });
      break;
    }
    tell('think', ++n, think.length, `${runs.length} solved`);
  }
  if (runs.length < 6) throw new Error(`The large LLM solved only ${runs.length} of ${think.length} rooms this way, too few to learn from.`);

  // 2. The large LLM sorts. It names kinds of thought, then the kind of each thought.
  tell('sort', 0, runs.length);
  const moves = await keep('kinds', async () => {
    for (const heat of TRIES) {
      const kinds = readKinds(await big(kindsRequest(runs), { max: 700, heat }));
      if (kinds.length >= 4) return kinds;
    }
    throw new Error('The large LLM did not give a usable list of moves.');
  });
  n = 0;
  for (const r of runs) {
    r.trail = await keep(`sort/${r.room}`, async () => readSorted(await big(sortRequest(moves, r.trail), { max: 20 + 8 * r.trail.length }), moves, r.trail));
    tell('sort', ++n, runs.length);
  }

  // 3. The map learns. First without every fourth run, to see how well it picks in runs it has not learned from.
  const taken = runs.map(r => moments(r.trail));
  const check = agree(teach(newMind(moves), taken.filter((_, i) => i % 4).flat()), taken.filter((_, i) => i % 4 === 0).flat());
  const lessons = taken.flat();
  const mind = teach(newMind(moves), lessons);
  const before = structuredClone(mind);
  const start = [...lessons];
  tell('map', { mind, check, lessons });

  // 4. The map tries rooms it has not seen, with the tiny LLM for the words. The large LLM corrects only the first wrong step.
  const fill = (m, shown) => async (s, name) => readThought(await tiny(fillRequest(m, shown, s, name), { max: 140 }));
  const seen = (who, room) => f => async (s, name) => {
    const t = await f(s, name);
    tell('see', { who, room, state: s, t: { ...t, name } });
    return t;
  };
  n = 0;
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
      results[side][room.id] = right(r, room) ? 'right' : isAnswer(r.answer, room.trap) ? 'tempting' : r.answer ? 'wrong' : 'none';
      tell('test', side, ++m, test.length, Object.values(results[side]).filter(x => x === 'right').length);
    });
  }
  return { mind, before, check, score, results };
}
