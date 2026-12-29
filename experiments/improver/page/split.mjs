// What the page tells about splitting and meeting: the ways the map built, and a thought that split, in plain words.
import { think, TRY } from '../story.mjs';
import { isRow, sayMade } from '../../split-and-meet/made.mjs';
import { WAY } from '../../split-and-meet/ways.mjs';

const cap = s => s[0].toUpperCase() + s.slice(1);
/* The map reads in small letters. A word that this story and question only write with a capital gets it back. */
export function casing(p) {
  const as = new Map();
  for (const x of [...p.story, p.ask].join(' ').match(/[A-Za-z]+/g) ?? []) {
    const k = x.toLowerCase();
    if (!as.has(k) || x === k) as.set(k, x);
  }
  return s => cap(s.replace(/[a-z]+/g, x => as.get(x) ?? x).replace(/(?<=[?] )[a-z]/g, x => x.toUpperCase()));
}
/* The lines of thought of one answer. Lines that follow the same thing are named by where they got. */
export function linesOf(tell, p) {
  const fix = casing(p);
  const all = tell.filter(x => x.line);
  const twice = new Set(all.map(x => x.line)).size < all.length;
  return { lines: all.map(x => ({ name: fix(twice ? x.to : x.line), says: x.says.map((t, i) => (x.at[i] === undefined ? fix(t) : t)), at: x.at })), meet: fix(tell.at(-1).meet) };
}

const way = parts => ({ parts });
/* The same part twice in a row is said as “do that again”. */
const again = s => s.replace(/then (.+?), then \1(?=, then)/g, 'then $1, then do that again');
const says = m => cap(isRow(m) ? sayMade(m).replace(/ask “.*” at every moment/, 'ask a smaller question at every moment') : again(sayMade(m))) + '.';
export const waysOf = map =>
  (map.made ?? [])
    .map(m => {
      const [wins, uses] = map.signs['any>' + m.id] ?? [0, 0];
      return { id: m.id, says: says(m), smaller: isRow(m) ? says(way(m.parts[0].slice('row:way '.length).split(', '))) : null, part: !!m.part, wins, uses };
    })
    .reverse();
/* What happened to the way it tried in this round. */
export const tried = b => (b ? { kind: b.kind, says: b.m ? says(b.m) : null, kept: b.v.kept, up: b.v.up, parts: b.parts.map(id => says(way(id.slice('way '.length).split(', ')))) } : null);
/* The next puzzle, from this one on, that the map answers with this way. One where the thought really splits comes first. */
export function puzzleWith(map, id, puzzles, from) {
  let any = -1;
  for (let i = 0; i < puzzles.length; i++) {
    const at = (from + i) % puzzles.length;
    const l = think(map, puzzles[at], { learning: false }).lines.find(l => l.step === id);
    if (l?.tell().filter(x => x.line).length > 1) return at;
    if (l && any < 0) any = at;
  }
  return any;
}
export const isOn = () => WAY.made && !!TRY.ways;
