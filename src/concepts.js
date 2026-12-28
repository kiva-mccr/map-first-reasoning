/* ---------- words the map has worked out to be one concept ----------
   Only shows what the memory found (memory.js, SET.kin). Pairs that share a word belong to one concept: cat, cats and
   kitten. */
function conceptsOf(pairs) {
  const groups = [];
  for (const words of [...pairs].map(p => p.split('|'))) {
    const mine = groups.filter(g => words.some(w => g.has(w)));
    const all = new Set([...mine.flatMap(g => [...g]), ...words]);
    groups.splice(0, groups.length, ...groups.filter(g => !mine.includes(g)), all);
  }
  return groups.map(g => [...g].sort((a, b) => a.length - b.length || (a < b ? -1 : 1)));
}
/* Lessons that never helped and wait on the side (helper.js, SET.idle). */
function asideSay(lessons) {
  const n = lessons.filter(p => p.aside).length;
  const say = x => x.toLocaleString('en');
  return n ? `${say(n)} of ${say(lessons.length)} lessons set aside.` : 'No lessons set aside yet.';
}
function conceptsSay(pairs, most = 6) {
  const all = conceptsOf(pairs);
  const more = all.length - most;
  const say = g => (g.length > 2 ? `${g.slice(0, -1).join(', ')} and ${g.at(-1)}` : g.join(' and '));
  if (!all.length) return 'No words joined into one concept yet.';
  return `Joined into one concept: ${all.slice(0, most).map(say).join('; ')}${more > 0 ? `; and ${more} more` : ''}.`;
}
