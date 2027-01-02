/* All parts together, in order. Plain script, needs parts.js. keep, big, tiny and tell are as in trial.js, and steps 1 to 3
   keep their pieces under the same names, so a large LLM that has thought for the first trial need not do so again. */
const ROUNDS = 3;
// For each kind of story in each round: for the map to try. Then once: extra ones for the Coach, and ones set apart to judge.
const POOL = { rooms: { think: 12, tries: 4, extra: 6, judge: 5 }, older: { think: 3, tries: 1, extra: 2, judge: 1 } };
const LOOK = 8;

function pools(rooms, pool = POOL) {
  const kinds = new Map();
  for (const r of rooms) if (!r.held) kinds.set(r.family, [...(kinds.get(r.family) ?? []), r]);
  const turns = (from, n) => {
    const out = [];
    const most = Math.max(...Object.values(pool).map(n));
    for (let i = 0; i < most; i++)
      for (const list of kinds.values()) {
        const p = pool[list[0].group];
        if (i < n(p) && list[from(p) + i]) out.push(list[from(p) + i]);
      }
    return out;
  };
  const after = p => p.think + ROUNDS * p.tries;
  return {
    think: turns(() => 0, p => p.think),
    rounds: Array.from({ length: ROUNDS }, (_, k) => turns(p => p.think + k * p.tries, p => p.tries)),
    extra: turns(after, p => p.extra),
    judge: turns(p => after(p) + p.extra, p => p.judge),
    test: rooms.filter(r => r.held)
  };
}

/* What the map is at one time. It is made anew from its lessons, so a trial that goes on ends with the same map. */
function makeBrain(moves, lessons, own, felt, on) {
  const feelings = newFeelings();
  for (const [s, name, by] of felt) feel(feelings, s, name, by);
  const brain = { on, moves, lessons, feelings, known: joiners(lessons), givers: givers(lessons) };
  brain.memory = on.memory || on.ahead ? remember(newMemory(), [...lessons, ...own]) : null;
  const met = lessons.map(m => ({ ...m, signs: sees(brain, m.state) }));
  for (const m of met) feelings.known[look(m.signs)] = (feelings.known[look(m.signs)] ?? 0) + 1;
  brain.mind = teach(newMind(moves), met);
  return brain;
}

/* The words of one thought of a kind: memory first, then the tiny LLM, and a second look if something is wrong with it. */
const wordsFor = (brain, tiny, heat) => async (s, name) => {
  const own = !heat && brain.on.memory ? recall(brain.memory, s, name) : null;
  if (own && !(brain.on.reread && clashes(s, own))) return own;
  const ms = fillRequest(brain.mind, brain.lessons, s, name);
  const text = await tiny(ms, { max: 140, heat });
  const t = { ...readThought(text), by: 'tiny' };
  const p = brain.on.reread && name !== ANSWER ? problem(s, t, brain.known) : null;
  if (!p) return t;
  const again = { ...readThought(await tiny([...ms, { role: 'assistant', content: text }, { role: 'user', content: `${p.text} Write the thought once more, in the same form.` }], { max: 140, heat })), by: 'tiny', again: true };
  // What is still odd then is not done: the fact is not written down, and nothing is crossed out.
  return problem(s, again, brain.known)?.odd ? { ...again, add: '', old: [], odd: true } : again;
};
/* The same, but a thought that comes out empty makes way for the next best kind, up to two times. */
const filler = (brain, tiny, heat = 0) => async (s, name) => {
  const ask = wordsFor(brain, tiny, heat);
  const t = await ask(s, name);
  if (!brain.on.second || !empty(brain, s, t, name)) return t;
  const others = rank(brain, s).filter(x => x.name !== name && x.name !== READ).slice(0, 2);
  for (const { name: next } of others) {
    const u = await ask(s, next);
    if (!empty(brain, s, u, next) && (u.add || u.old.length || u.answer)) return { ...u, name: next, second: name };
  }
  return t;
};
const walk = (brain, room, fill, from, first) => goWithMap(brain.mind, room, fill, from, first, s => rank(brain, s));

/* The map looks for its own mistake: one change at a time, where it was least sure, and goes on from there. */
async function lookBack(brain, room, run, tiny, right) {
  const spots = run.trail.flatMap((t, at) => {
    const list = rank(brain, t.state);
    const out = list.length > 1 ? [{ at, gap: list[0].pull - list[1].pull, name: list[1].name }] : [];
    // Words from the tiny LLM may be at fault too. Not the answer's own words: there a second try would only be a guess.
    if (t.by === 'tiny' && t.name !== ANSWER) out.push({ at, gap: t.again || !t.useful ? 0 : 2, name: t.name, other: true });
    return out;
  });
  spots.sort((a, b) => a.gap - b.gap);
  for (const x of spots.slice(0, LOOK)) {
    const { state } = run.trail[x.at];
    const t = x.name === READ ? null : await filler(brain, tiny, x.other ? 0.7 : 0)(state, x.name);
    const first = { name: x.name, ...t };
    const rest = await walk(brain, room, filler(brain, tiny), state, first);
    // An answer that is not on the board came out of nowhere.
    if (right(rest, room) && onBoard(rest.trail.at(-1).state, rest.answer)) return { at: x.at, first, run: { answer: rest.answer, trail: [...run.trail.slice(0, x.at), ...rest.trail] } };
  }
  return null;
}

async function askLarge(brain, room, run, { big, tiny }, right) {
  const fixes = [];
  for (let k = 0; k < 3 && !right(run, room); k++) {
    const c = readCorrection(await big(correctRequest(brain.mind, room, run.trail), { max: 260, heat: k ? 0.5 : 0 }), brain.mind, run.trail);
    if (!c) continue;
    const { state, name } = run.trail[c.at];
    fixes.push({ state, first: c.first, was: name });
    const rest = await walk(brain, room, filler(brain, tiny), state, c.first);
    run = { answer: rest.answer, trail: [...run.trail.slice(0, c.at), ...rest.trail] };
  }
  return right(run, room) ? { fixes, run } : null;
}

const lesson = (state, first) => ({ state, name: first.name, thought: first.name === READ ? undefined : first });
const tally = (list, f) => list.filter(f).length;

/* `apart`: the test also leaves out one part at a time. */
async function runAll({ rooms, pool, on, apart = true, big, tiny, keep, tell }) {
  const { think, rounds, extra, judge, test } = pools(rooms, pool);
  const plan = PARTS.map(([k]) => (on[k] ? '1' : '0')).join('');
  const llms = { big, tiny, keep, tell };
  const base = await learnFrom(think, llms);
  let { lessons } = base;
  let own = [];
  let felt = [];
  const make = (more = [], parts = on) => makeBrain(base.moves, [...lessons, ...more], own, felt, parts);
  let brain = make();
  const past = [];
  const log = [];
  const left = [...extra];
  const show = (who, room, fill) => async (s, name) => {
    const t = await fill(s, name);
    tell('see', { who, room, state: s, t: { name, ...t } });
    return t;
  };
  const size = () => tell('map', { mind: brain.mind, check: base.check, lessons: brain.lessons, memory: brain.memory, feelings: brain.feelings });
  size();

  for (const [k, list] of rounds.entries()) {
    const now = brain;
    const done = {};
    let n = 0;
    tell('tries', k, 0, list.length);
    // Within a round the map stays as it is, so the stories can go side by side.
    await lanes(MANY.tiny, list, async room => {
      done[room.id] = await keep(`all/${plan}/${k}/${room.id}`, async () => {
        const run = await walk(now, room, show('The map', room, filler(now, tiny)));
        const out = { right: right(run, room), run };
        if (out.right) return out;
        const mine = on.hindsight ? await lookBack(now, room, run, tiny, right) : null;
        if (mine) return { ...out, own: mine };
        return { ...out, shown: on.lifeline ? await askLarge(now, room, run, { big, tiny }, right) : null };
      });
      tell('tries', k, ++n, list.length);
    });
    for (const room of list) {
      const { right: ok, run, own: mine, shown } = done[room.id];
      past.push([shaky(now, run), ok]);
      const good = ok ? run : (mine?.run ?? shown?.run);
      const steps = good?.trail ?? [];
      // A run may come right with poor thoughts in it. So its thoughts only go to the memory, which trusts nothing it has
      // not met twice. What teaches the map, and is shown to the tiny LLM, stays the large LLM's thoughts and mended steps.
      own = [...own, ...steps.filter(t => t.useful && !t.odd && !t.again && !t.second).map(t => lesson(t.state, t))];
      const mended = mine ? [[run.trail[mine.at], mine.first]] : (shown?.fixes ?? []).map(f => [{ state: f.state, name: f.was }, f.first]);
      lessons = [...lessons, ...mended.flatMap(([was, first]) => Array(3).fill(lesson(was.state, first)))];
      felt = [...felt, ...steps.map(t => [t.state, t.name, 0.3]), ...mended.map(([was]) => [was.state, was.name, -1]), ...(good ? [] : run.trail.map(t => [t.state, t.name, -0.3]))];
    }
    const row = { round: k + 1, of: list.length, right: tally(list, r => done[r.id].right), own: tally(list, r => done[r.id].own), shown: tally(list, r => done[r.id].shown) };
    const words = list.flatMap(r => done[r.id].run.trail).filter(t => t.by);
    row.memory = tally(words, t => t.by === 'memory') / (words.length || 1);
    brain = make();

    // The Coach: a lesson for each of the kinds that fail most, all on trial together.
    if (on.coach) {
      const fails = {};
      for (const r of list) if (!done[r.id].right) (fails[r.family] ??= []).push(r);
      const weak = Object.keys(fails).filter(f => fails[f].length * 2 >= tally(list, r => r.family === f)).sort((a, b) => fails[b].length - fails[a].length).slice(0, 6);
      const runs = [];
      for (const f of weak) {
        const i = left.findIndex(r => r.family === f);
        if (i < 0) continue;
        const r = await thinkThrough(left.splice(i, 1)[0], base.used, llms);
        if (r) runs.push(await sortRun(r, base.moves, llms));
      }
      if (runs.length) {
        const more = runs.flatMap(moments);
        const trial = [...judge, ...weak.flatMap(f => fails[f])];
        const score = async (b, which) => {
          const got = {};
          await lanes(MANY.tiny, trial, async room => (got[room.id] = (await keep(`all/${plan}/${k}/${which}/${room.id}`, async () => ({ right: right(await walk(b, room, filler(b, tiny)), room) }))).right));
          return [tally(judge, r => got[r.id]), tally(trial, r => got[r.id])];
        };
        const next = make(more);
        const [was, is] = [await score(brain, 'without'), await score(next, 'with')];
        row.coach = { lessons: runs.length, was, is, kept: is[0] >= was[0] && is[1] > was[1] };
        if (row.coach.kept) {
          lessons = [...lessons, ...more];
          brain = next;
        }
      }
    }
    row.wordings = brain.memory ? Object.values(brain.memory.sound).flat().length : 0;
    log.push(row);
    tell('round', log);
    size();
  }

  // The test, on stories nobody has seen. Nothing is learned here.
  const plainMap = { on: {}, givers: new Set(), moves: base.moves, mind: base.mind, lessons: base.lessons, feelings: newFeelings() };
  const without = PARTS.filter(([k]) => apart && ['memory', 'ahead', 'reread', 'second', 'feelings'].includes(k) && on[k]).map(([k, name]) => [`no-${k}`, `All, but without ${name.toLowerCase()}`, make([], { ...on, [k]: false })]);
  const sides = [['whole', 'Tiny LLM alone, sees the whole story'], ['taught', 'The map of the first trial, no parts', plainMap], ['all', 'All chosen parts together', brain], ...without];
  const results = {};
  for (const [side, , b] of sides) {
    results[side] = {};
    let n = 0;
    tell('test', side, 0, test.length);
    await lanes(MANY.tiny, test, async room => {
      const key = !b ? `test/${side}/${room.id}` : side === 'taught' ? `all/plain/${room.id}` : `all/${plan}/test/${side}/${room.id}`;
      const r = await keep(key, async () => {
        if (!b) return { answer: readWhole(await tiny(wholeRequest(room), { max: 40 })) };
        const run = await walk(b, room, show('The map', room, filler(b, tiny)));
        // Only what is needed to read it again: the boards would make the saved file huge.
        const trail = run.trail.map(t => ({ at: t.state.sentence, name: t.name, add: t.add, old: t.old, by: t.by, second: t.second }));
        return { answer: run.answer, trail, sure: sureness(past, shaky(b, run)) };
      });
      const words = (r.trail ?? []).filter(t => t.name !== READ);
      results[side][room.id] = { is: right(r, room) ? 'right' : room.trap && isAnswer(r.answer, room.trap) ? 'tempting' : r.answer ? 'wrong' : 'none', sure: r.sure, memory: tally(words, t => t.by === 'memory'), words: words.length };
      tell('test', side, ++n, test.length, tally(Object.values(results[side]), x => x.is === 'right'));
    });
  }
  return { on, moves: base.moves, check: base.check, log, sides: sides.map(s => s.slice(0, 2)), results, mind: brain.mind, before: base.mind };
}
