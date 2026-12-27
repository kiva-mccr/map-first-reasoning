// Changes to the engine that losses.mjs can try. Each takes the engine's code and gives it back changed.
const swap = (s, a, b) => { if (s.split(a).length !== 2) throw new Error('Expected once: ' + a); return s.replace(a, () => b); };
export const FIXES = {
  /* "The map is in the attic" is not the last word while the line that Omar put the map down has not been used, even when Omar moved on after that. */
  dropped: s => swap(s, 'if (e) return e;             // something happened later to the same one', `if (e) return e;
    const thing = say.split(' is in ')[0], about = events.filter(l => / is in /.test(say) && has(l, thing.replace(/^(the|a|an) /, ''))), since = about.find(l => used.has(l.n)); const gap = since && about.find(l => !used.has(l.n) && l.n > since.n); if (gap) return gap;`),
  /* "Hana is older than June" compares two. It says nothing about who is at the end, so it is never the last word. "Nobody is older than Hana" is. */
  pair: s => swap(s, 'if (/ or /.test(claim) || leftToUse(th, c)) return null;', "if (/ or /.test(claim) || / than /.test(claim) && !/ (nobody|anyone)/.test(claim) || leftToUse(th, c)) return null;"),
  /* "Ana had the lamp before that" looks back: what is left is an earlier line about the lamp, not a later one. */
  before: s => swap(s, 'const news = given.find(', `if (/ before that$/.test(bare(c.sentence))) {
    const first = Math.min(...[...used].filter(n => !L[n - 1].template)); return L.filter(l => !l.template && !l.asks && l.n < first).find(l => has(l, end)) ?? null;
  }
  const news = given.find(`),
  /* A step that vouched for a wrong claim takes the full blame, as the answer step does. Without this it gets a quarter. */
  blame: s => swap(s, "ends = id => find(map, id.split('>')[1])?.makes === 'answer';", "ends = id => find(map, id.split('>')[1])?.makes === 'answer' || id.endsWith('>' + LAST_CHECK.id);"),
  /* What to do after the step is learned apart for each kind of line it vouched for: after "Dora has the lamp" is not the same as after "Ana had it before that". */
  place: s => swap(s, "...about }); th.last = t.id;", "...about }); th.last = t.id === LAST_CHECK.id ? t.id + ' ' + th.lines[line.fillers[0].line - 1].template : t.id;")
};
