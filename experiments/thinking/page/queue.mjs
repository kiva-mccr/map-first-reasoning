// The queue behind the page: for every LLM the same test. The LLM reads for the map, the maps practise and answer, then the LLM answers alone.
// Knows nothing about the page or how an LLM is run, so it can be tried without a browser.
import { alone, factsOf, known, MOST, pieces, read, wordIn } from '../ask.mjs';
import { noCard, wasReset } from './card.mjs';
import { even, lead, meanOf, shuffled } from '../common.mjs';
import { practise, think } from '../map.mjs';

export const SIZE = { maps: 8, share: 0.8, examples: 16, thinking: 27, piece: 3 };
export const PRACTISED = 3;
export const ALONE = [['word', 16], ['steps', 16], ['steps', 0]];
// Seconds a request may take, until there is something to go by.
const GUESS = { read: 13, word16: 19, steps16: 23, steps0: 13, thinking0: 150 };

const names = data => [...new Set(data.practice.map(p => p.answer))].sort();
/* Every request of one LLM, in the order they are made, except that long thinking comes last, after all LLMs have done the rest.
   Replies are kept by their place in this list, so anything new goes at the end. */
export function requests(data) {
  const examples = even(data.practice, p => p.hops, SIZE.examples / 2, 3).slice(0, SIZE.examples), words = names(data), out = [];
  const reading = (part, list) => {
    for (const p of list) for (const [now, before] of pieces(p.story, SIZE.piece)) out.push({ kind: 'read', part, p, about: now, say: read(now, true, before), most: 400 });
  };
  reading('practice', data.practice);
  reading('test', data.test);
  const ask = (how, shown, list) => list.forEach(p => out.push({ kind: how + shown, p, about: p.question, say: alone(p, words, examples.slice(0, shown), how !== 'word' && how), most: MOST[how], think: how === 'thinking' }));
  for (const [how, shown] of ALONE) ask(how, shown, data.test);
  ask('thinking', 0, data.test.slice(0, SIZE.thinking));
  reading('practice', data.more.practice);
  reading('test', data.more.test);
  for (const [how, shown] of ALONE) ask(how, shown, data.more.test);
  return out;
}

const trained = new WeakMap(); // the maps and their answers stay the same once all is read, so they are made once
/* What an LLM's replies so far come to. replies: one for each request, or undefined. */
export function result(data, list, replies) {
  const tests = [...data.test, ...data.more.test], words = names(data), facts = new Map(), open = new Set(), by = {}, far = p => p.hops > PRACTISED;
  list.forEach((r, i) => {
    if (r.kind !== 'read') { if (replies[i] !== undefined) (by[r.kind] ??= new Map()).set(r.p.id, +(wordIn(replies[i], words) === r.p.answer)); return; }
    if (replies[i] === undefined) open.add(r.p.id);
    facts.set(r.p.id, (facts.get(r.p.id) ?? '') + '\n' + (replies[i] ?? ''));
  });
  const withFacts = p => ({ ...p, facts: known(factsOf(facts.get(p.id)), p.story) }), ready = !open.size, out = { alone: {}, map: null };
  const pc = (l, keep) => { const x = l.filter((_, i) => keep(tests[i])); return x.length ? (100 * x.reduce((a, b) => a + b, 0)) / x.length : null; };
  for (const kind in by) {
    const l = tests.filter(p => by[kind].has(p.id)), right = l.map(p => by[kind].get(p.id)), only = l.filter(far).map(p => by[kind].get(p.id));
    out.alone[kind] = { done: l.length, never: only.length ? (100 * only.reduce((a, b) => a + b, 0)) / only.length : null, all: (100 * right.reduce((a, b) => a + b, 0)) / right.length };
  }
  if (!ready) return out;
  const practice = [...data.practice, ...data.more.practice].map(withFacts), test = tests.map(withFacts), each = Math.round(practice.length * SIZE.share);
  const makeMaps = () => Array.from({ length: SIZE.maps }, (_, i) => practise(shuffled(practice, 101 + i).slice(0, each)));
  if (!trained.has(replies)) trained.set(replies, makeMaps().map(m => test.map(p => think(m, p.facts, p.ask))));
  const said = trained.get(replies), rows = said.map(l => l.map((r, i) => +(r.answer === test[i].answer))), mean = meanOf(rows);
  out.map = { never: pc(mean, far), practised: pc(mean, p => !far(p)), single: rows.map(r => pc(r, far)), threads: test.map((p, i) => ({ p, r: said[0][i] })) };
  const whole = Object.entries(out.alone).filter(([, a]) => a.done === tests.length).sort((a, b) => b[1].never - a[1].never);
  if (whole.length === ALONE.length) {
    const against = (kind, l) => lead(l.map(i => mean[i]), l.map(i => by[kind].get(test[i].id)));
    const all = [...test.keys()].filter(i => far(test[i])), fresh = all.filter(i => i >= data.test.length), [kind, a] = whole[0];
    out.best = { kind, never: a.never, lead: against(kind, all) };
    // The rule: on the new questions alone, against each of the LLM's three ways.
    out.fresh = { map: pc(mean, p => data.more.test.some(t => t.id === p.id)), leads: Object.fromEntries(ALONE.map(([how, shown]) => [how + shown, against(how + shown, fresh)])) };
  }
  return out;
}

export const speed = w => (w?.ms > 0 ? (1000 * w.tokens) / w.ms : null);

/* Runs everything that is not done yet. host.open(llm) gives { ask(say, most, think) } and throws if this computer can't run it.
   ask calls back for every token, which gives the speed: tokens after the first one, over the time since the first one.
   When something breaks: host.trouble(llm, r, e) notes it, host.rest(seconds) waits, and host.afresh() loads the page again, because a
   lost card often comes back only then. It gives false if that was tried too often in a row, and then the run ends with the error.
   host.kept(llm) gives the replies kept from before, host.keep(llm, i, reply) keeps one. */
export async function run({ data, llms, host }) {
  const list = requests(data), state = host.state;
  for (const llm of llms) state[llm.id] ??= { replies: await host.kept(llm), times: {}, wrote: (await host.wrote(llm)) ?? { tokens: 0, ms: 0 }, failed: null, tries: 0 };
  for (const late of [false, true]) for (const llm of llms) {
    const s = state[llm.id], todo = list.map((r, i) => [r, i]).filter(([r, i]) => (r.kind === 'thinking0') === late && s.replies[i] === undefined);
    if (!todo.length || s.failed) continue;
    let engine = null;
    for (const [r, i] of todo) {
      if (host.stopped()) break;
      while (s.replies[i] === undefined && !s.failed && !host.stopped()) try {
        if (!engine) { host.now(llm, null); engine = await host.open(llm); }
        host.now(llm, r);
        const began = Date.now(), now = { tokens: 0, ms: 0 };
        let first = 0;
        const reply = await engine.ask(r.say, r.most, !!r.think, (text, n) => {
          const at = performance.now();
          if (!first) first = at;
          now.tokens = n - 1; now.ms = at - first;
          host.live(text, speed(now));
        });
        s.wrote.tokens += now.tokens; s.wrote.ms += now.ms;
        const t = (s.times[r.kind] ??= { n: 0, ms: 0 });
        t.n++; t.ms += Date.now() - began; s.tries = 0;
        s.replies[i] = reply;
        await host.keep(llm, i, reply, s.wrote);
        host.done(llm, r, reply);
      } catch (e) {
        // Try this LLM twice more, then leave it out and go on with the next. If the card itself can't be opened, no LLM is to blame.
        host.trouble(llm, r, e);
        Promise.resolve(engine?.close?.()).catch(() => {});
        engine = null;
        if (!noCard(e) && ++s.tries > 2) { s.failed = String(e?.message ?? e).slice(0, 300); host.failed(llm, s.failed); }
        if (host.stopped()) break;
        await host.rest(wasReset(e) || noCard(e) ? 15 : 5);
        if ((wasReset(e) || noCard(e)) && !(await host.afresh())) throw e;
      }
      if (s.failed) break;
    }
    // The next LLM only fits once this one is out of the card's memory.
    if (engine) { await Promise.resolve(engine.close()).catch(() => {}); await host.rest(5); }
    if (host.stopped()) return false;
  }
  return true;
}

/* Seconds left, from how long each kind of request took this LLM, or the others, or a guess. */
export function left(data, llms, state) {
  const list = requests(data), mean = (s, k) => (s?.times[k]?.n > 2 ? s.times[k].ms / s.times[k].n / 1000 : null);
  let sum = 0;
  for (const llm of llms) {
    const s = state[llm.id];
    if (s?.failed) continue;
    for (const [i, r] of list.entries()) if (s?.replies[i] === undefined) {
      const others = llms.map(l => mean(state[l.id], r.kind)).filter(Boolean);
      sum += mean(s, r.kind) ?? (others.length ? others.reduce((a, b) => a + b, 0) / others.length : GUESS[r.kind]);
    }
  }
  return sum;
}
