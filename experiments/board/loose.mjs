// The same puzzle told the way people talk: after its first mention a thing is "that ring" or "it".
export function loosely(p) {
  const seen = new Set();
  let last = null;
  const story = p.story.map(([s, kind], i) => {
    const said = s.replace(/\b(picked up|gave|put down) the ([a-z]+)\b/g, (all, did, thing) => {
      const known = seen.has(thing);
      const it = known && last === thing;
      seen.add(thing);
      last = thing;
      return !known ? all : it && i % 2 ? `${did} it` : `${did} that ${thing}`;
    });
    return [said.replace(/^Every ([a-z]+) is /, (_, kind) => `${kind === 'mouse' ? 'Mice' : kind[0].toUpperCase() + kind.slice(1) + 's'} are `), kind];
  });
  return { ...p, id: p.id + '-loose', story, one: undefined };
}
