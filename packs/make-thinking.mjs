// Writes thinking-puzzles-1.json: the practice puzzles of the trial in experiments/habits, the first six kinds and the
// five of the further six that helped, with every sentence the usual steps can write about them, right or wrong.
// The reasoning is written with "From A and B, it follows that C". Never edit the JSON by hand: node
// packs/make-thinking.mjs
import { writeFileSync } from 'node:fs';
import { MAKE, make, practice } from '../experiments/habits/puzzles.mjs';
import { rowsFor } from '../experiments/habits/lessons.mjs';
import { MAKE as MORE, practice as morePractice } from '../experiments/habits/more-puzzles.mjs';
import { lessons as moreLessons } from '../experiments/habits/more-lessons.mjs';
const FIVE = Object.fromEntries(Object.entries(MORE).filter(([k]) => k !== 'onecause'));
const firstRows = p => rowsFor(p, id => id !== 'goal' && id !== 'need', 'old'); // "One cause for both" did not help
const low = s => s.toLowerCase().replace(/[.?]$/, '').replace(/,/g, ' ,').trim();
const cap = s => s[0].toUpperCase() + s.slice(1);
const withRows = (list, tag, each, rowsOf = firstRows) =>
  list.map((p, at) => {
    const names = new Set(
      p.story
        .flatMap(([s]) => s.replace(/^(The|If|To|Every) /, '').match(/\b[A-Z][a-z]+/g) ?? [])
        .map(w => w.toLowerCase())
    );
    const nice = s => s.replace(/ ,/g, ',').replace(/\b[a-z]+\b/g, w => (names.has(w) ? cap(w) : w));
    const text = { q: low(p.ask) };
    p.story.forEach(([s], i) => {
      text['s' + (i + 1)] = low(s);
    });
    const rows = rowsOf(p).map(([id, label, blanks, after, { from, true: truth }]) => {
      const said = blanks['new fact'] ?? blanks['what is left'] ?? blanks.result ?? null;
      text[label] = id === 'because' ? blanks.cause[0] : said?.[0];
      const out = {};
      const open = b => ['new fact', 'what is left'].includes(b);
      for (const [b, [w]] of Object.entries(blanks))
        out[b] = [
          nice(w),
          open(b)
            ? null
            : b === 'fact 2'
              ? from[1]
              : (from.find(l => (' ' + text[l] + ' ').includes(' ' + w + ' ')) ?? from[0])
        ];
      if (id === 'rule') out.result[1] = from[1];
      if (id === 'because') out.cause[1] = from[1];
      return [id, label, out, after, { true: truth, from, ...(id === 'ruleout' ? { spends: from[1] } : {}) }];
    });
    return { ...p, id: `${p.family}-${tag}${(at % each) + 1}`, thinking: true, table: rows };
  });
const puzzles = [
  ...withRows(practice(), 't', 9),
  ...withRows(
    morePractice().filter(p => FIVE[p.family]),
    't',
    9,
    moreLessons
  )
];
const held = [
  ...withRows(make(31010, { stories: 4 }), 'h', 4),
  ...withRows(make(32010, { stories: 4, kinds: FIVE }), 'h', 4, moreLessons)
]; // held: new stories, only for judging a map, never for teaching one
writeFileSync(
  new URL('thinking-puzzles-1.json', import.meta.url),
  JSON.stringify({
    format: 'thought-map-pack',
    name: 'Thinking puzzles',
    version: 2,
    families: Object.fromEntries(Object.entries({ ...MAKE, ...FIVE }).map(([k, [n]]) => [k, n])),
    puzzles,
    held
  })
);
console.log(puzzles.length, 'puzzles to practise,', held.length, 'held back');
