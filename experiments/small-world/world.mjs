// A small world: rooms, small places that stand in a room, things, and people who walk, carry, put down and give.
// The world keeps its own state. The map only gets what the senses noticed, and look() tells the truth after it has answered.
import { news, pathway, through } from './senses.mjs';
const PEOPLE = 'Ana Ben Cal Dora Eli Fay Gus Hana Ivo June Kai Lena'.split(' '), THINGS = 'ring coin lamp ball map key book shell ticket flute'.split(' ');
const ROOMS = 'cellar attic kitchen garage garden library hall barn'.split(' '), SMALL = 'tent shed crate basket'.split(' '), CUPS = 'red blue green white'.split(' ');
export const KINDS = ['carried', 'left', 'inside', 'has', 'first', 'cup', 'given', 'carried inside', 'left inside'];
export const KEPT_OUT = ['carried inside', 'left inside'];                 // need "it goes where they go" (or "stays where it was left") and joining two places

/* The first sense: sees what happens and says it in the words the practice puzzles use. */
const the = x => 'the ' + x, The = x => 'The ' + x;
export const sight = { name: 'sight', notice: h => ({
  walk: () => ({ said: `${h.who} went to ${the(h.to)}.`, kind: 'happening' }), take: () => ({ said: `${h.who} picked up ${the(h.thing)}.`, kind: 'happening' }),
  drop: () => ({ said: `${h.who} put down ${the(h.thing)}.`, kind: 'happening' }), give: () => ({ said: `${h.who} gave ${the(h.thing)} to ${h.to}.`, kind: 'happening' }),
  stands: () => ({ said: `${The(h.what)} is in ${the(h.where)}.`, kind: 'state' }), either: () => ({ said: `${The(h.what)} is in ${the(h.of[0])} or ${the(h.of[1])}.`, kind: 'state' }),
  empty: () => ({ said: `${The(h.what)} is not in ${the(h.where)}.`, kind: 'state' })
})[h.is]?.() ?? null };

/* One scene. rnd() gives 0 to 1. busy: how many times as much happens, with two more people and two more things. nested: people may walk into a small place, which stands in a room. */
export function scene(rnd, { nested = false, busy = 1, senses = [sight], gate = news } = {}) {
  const pick = l => l[Math.floor(rnd() * l.length)], some = (l, n) => { const a = [...l]; return Array.from({ length: n }, () => a.splice(Math.floor(rnd() * a.length), 1)[0]); };
  const rooms = some(ROOMS, 4), small = some(SMALL, 2), people = some(PEOPLE, 2 + Math.floor(rnd() * 2) + (busy > 1 ? 2 : 0)), things = some(THINGS, busy > 1 ? 8 : 6), path = pathway(senses, gate);
  const loose = things.slice(0, -4), [boxed, hidden] = things.slice(-4), at = {}, inside = {}, holder = {}, past = {}, tell = h => path.take(h);
  const start = 'where it began'; for (const x of [...people, ...loose]) at[x] = start;                    // everyone starts together, in a place nobody names
  const standing = [], still = rnd(), later = [];
  if (nested || still < .5) { for (const s of small.slice(0, nested ? 2 : 1)) { inside[s] = pick(rooms); standing.push({ is: 'stands', what: s, where: inside[s] }); }
    if (!nested || rnd() < .4) { inside[boxed] = small[0]; standing.push({ is: 'stands', what: boxed, where: small[0] }); } }
  else if (still < .75) { const of = some(CUPS, 2).map(c => c + ' cup'); inside[hidden] = of[0]; standing.push({ is: 'either', what: hidden, of: rnd() < .5 ? of : [of[1], of[0]] }); later.push({ is: 'empty', what: hidden, where: of[1] }); }
  for (const h of rnd() < .5 ? standing : standing.reverse()) if (nested ? h : rnd() < .5) tell(h); else later.push(h);
  const goals = busy * (3 + Math.floor(rnd() * 4));
  for (let i = 0; i < goals; i++) {
    const acts = people.flatMap(who => {
      const here = loose.filter(t => !holder[t] && at[t] === at[who]), mine = loose.filter(t => holder[t] === who), near = people.filter(p => p !== who && at[p] === at[who]);
      return [...here.flatMap(thing => [1, 2, 3].map(() => ({ is: 'take', who, thing }))), ...(at[who] === start ? [] : mine.map(thing => ({ is: 'drop', who, thing }))), ...mine.flatMap(thing => near.map(to => ({ is: 'give', who, thing, to }))),
        ...(mine.length ? [1, 2, 3] : [1]).map(() => ({ is: 'walk', who, to: pick([...rooms, ...(nested ? [...small, ...small] : [])].filter(r => r !== at[who])) }))];
    }), h = pick(acts), note = t => (past[t] ??= []).push({ ...h, at: at[h.who] });
    if (h.is === 'walk') { at[h.who] = h.to; for (const t of loose) if (holder[t] === h.who) { at[t] = h.to; note(t); } } else if (h.is === 'take') { holder[h.thing] = h.who; note(h.thing); } else if (h.is === 'drop') { delete holder[h.thing]; note(h.thing); } else { holder[h.thing] = h.to; note(h.thing); }
    tell(h);
  }
  later.forEach(tell);
  /* The truth, by following the world itself: which room or cup, and who. */
  const room = x => { let p = inside[x] ?? at[x]; while (inside[p]) p = inside[p]; return p; };
  const look = q => ({ where: () => the(room(q.thing)), has: () => holder[q.thing], first: () => past[q.thing].find(h => h.is === 'give').who })[q.about]();
  /* The questions whose answer can be worked out from what happened, and what kind of thinking each needs. */
  const ask = [];
  if (inside[boxed]) ask.push({ kind: 'inside', about: 'where', thing: boxed, say: `Which room is the ${boxed} in?` });
  if (inside[hidden]) ask.push({ kind: 'cup', about: 'where', thing: hidden, say: `Which cup hides the ${hidden}?` });
  for (const t of loose) { const l = past[t] ?? [], last = l.at(-1); if (!last) continue;
    const got = l.findLastIndex(h => h.is === 'take' || h.is === 'give'), base = last.is === 'walk' ? l[got].is === 'give' ? 'given' : 'carried' : last.is === 'drop' ? 'left' : null, deep = inside[at[t]];
    if (base) { if (!deep) ask.push({ kind: base, about: 'where', thing: t, say: `Where is the ${t}?` }); else if (base !== 'given') ask.push({ kind: base + ' inside', about: 'where', thing: t, say: `Which room is the ${t} in?` }); }
    if (l.some(h => h.is === 'give')) { if (holder[t]) ask.push({ kind: 'has', about: 'has', thing: t, say: `Who has the ${t} now?` }); ask.push({ kind: 'first', about: 'first', thing: t, say: `Who had the ${t} first?` }); } }
  return { path, ask, look };
}

/* One thing to think about, as the engine wants it, or null when the scene has no question of a wanted kind. The answer is filled in by look()
   here, and the engine reads it only once the thought has ended. */
export function wonder(s, want, rnd, id, gate = null) {
  const l = s.ask.filter(q => want(q.kind)); if (!l.length) return null; const q = l[Math.floor(rnd() * l.length)];
  return { id, family: 'world', kind: q.kind, held: false, story: gate ? through(gate, s.path.story(), q.say) : s.path.story(), ask: q.say, get answer() { return s.look(q); }, table: [] };
}
