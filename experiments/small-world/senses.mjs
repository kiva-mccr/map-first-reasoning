// How something from outside becomes a sentence the map can think with.
// A sense is { name, notice(happening) }. notice gives { said, kind, sure } or null if it notices nothing. said: one plain sentence.
// kind: 'happening' for something that takes place, 'state' for how things are. sure: 0 to 1. Nothing after the sense knows what it was,
// so a sense for sound or pictures needs only its own notice().
const KIND = { happening: 'question', state: 'fact' };                     // what the engine calls the two kinds of story line

/* Lets a sentence through if it is news. A gate is (line, lines so far) => true or false; what it holds back is kept in "missed". */
export const news = (line, lines) => !lines.some(l => l.said === line.said && line.kind === 'state');

export function pathway(senses, gate = news) {
  const lines = [], missed = [];
  return {
    lines, missed,
    take(happening) { for (const s of senses) { const n = s.notice(happening); if (!n) continue; const line = { sure: 1, ...n, sense: s.name }; (gate(line, lines) ? lines : missed).push(line); } },
    /* What the engine calls a story. The third part of a line, which sense and how sure, is not read by the engine yet. */
    story: () => lines.map(l => [l.said, KIND[l.kind], { sense: l.sense, sure: l.sure }])
  };
}

/* A gate that knows what is asked. It lets a line in if the line holds what is asked about, or if its subject (the first name or thing in it)
   has come up in a line that did. When something new has come up, it looks again at what it held back. A question that names nothing from the
   story opens it for everything. The order of the lines stays. It only looks at names and things, never at what happened. */
const named = s => (s.replace(/^(If|Every|Then|Who|Which|What|Where|How) /, '').match(/\b(?:[Tt]he (?:(?:red|blue|green|white|black) )?[a-z]+|an? [a-z]+|[A-Z][a-z]+)/g) ?? []).map(w => w.toLowerCase().replace(/^(the|an?) /, ''));
export function about(story, ask, aside = () => false) {
  const words = story.map(l => [...new Set([...named(l[0]), ...(/^Every (\w+)/.exec(l[0])?.slice(1) ?? [])])]), asks = new Set(named(ask).filter(w => words.some(l => l.includes(w)))), first = i => /^Every (\w+)/.exec(story[i][0])?.[1] ?? words[i][0];
  if (!asks.size) return story.map(() => true); const up = new Set(asks), open = story.map(() => false);
  for (let more = true; more;) { more = false; story.forEach(([s, kind], i) => { if (open[i]) return; const on = words[i].some(w => asks.has(w)); if (!on && (!up.has(first(i)) || aside(s, up, kind))) return; open[i] = more = true; for (const w of words[i]) if (on || !new RegExp(`\\b${w}\\b`, 'i').test(s.replace(new RegExp(`\\b(the|an?) ((red|blue|green|white|black) )?${w}\\b`, 'gi'), ''))) up.add(w); }); }
  return open;
}
/* The same gate, but it also holds back what somebody does with a thing that has not come up: "Ana picked up the lamp" when the ring is asked for.
   The thing is the one the doing is done to, so not a place somebody goes to. */
const doneTo = s => (/^[A-Z][a-z]+ /.test(s) && !/^(The|If|Every|Then|A|An) /.test(s) ? [...s.matchAll(/(\w+) (?:the|an?) ((?:(?:red|blue|green|white|black) )?[a-z]+)/g)] : []).filter(m => !/^(to|in|into|at|from|than|is|by|for|inside|towards?)$/.test(m[1])).map(m => m[2]);
export const closely = (story, ask) => about(story, ask, (s, up, kind) => kind === KIND.happening && doneTo(s).some(t => !up.has(t)));
/* Lets as many lines in as another gate does, but any of them. */
export const byLuck = (gate, rnd) => (story, ask) => { const n = gate(story, ask).filter(Boolean).length, left = story.map((_, i) => i), take = new Set(); while (take.size < n) take.add(left.splice(Math.floor(rnd() * left.length), 1)[0]); return story.map((_, i) => take.has(i)); };
export const through = (gate, story, ask) => { const open = gate(story, ask); return story.filter((_, i) => open[i]); };
