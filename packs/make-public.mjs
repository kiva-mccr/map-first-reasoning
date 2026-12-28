// Picks the public puzzles in the page from files that are not in the repository: node packs/make-public.mjs <folder>.
// The folder holds babi/test.jsonl and babi/valid.jsonl (one puzzle a line: passage, question, answer, task) and bbh/
// with three files from BIG-Bench Hard. experiments/public-puzzles/README.md says where they come from.
import { readFileSync, writeFileSync } from 'node:fs';
import { read } from '../parts.mjs';
import { babi, bbh, sample } from '../experiments/public-puzzles/puzzles.mjs';

const folder = process.argv[2];
const EACH = 20;
const { SHORT, FRESH } = new Function(read('src/engine.js') + '\nreturn { SHORT, FRESH };')();
const textOf = p => p.story.map(s => s[0]).join('\n') + '|' + p.ask;
const used = new Set([...SHORT, ...FRESH].map(textOf)); // the page has 24 stories from bAbI already
const tests = [...babi(`${folder}/babi/test.jsonl`, { used }), ...bbh(`${folder}/bbh`)];

/* The 115 puzzles of the small trial are left out, because how a story is handed to the map was settled on them. */
const seen = new Set(sample(tests, 10, 7, 5).map(textOf));
const test = sample(
  tests.filter(p => !seen.has(textOf(p))),
  EACH,
  21
);
const taken = new Set([...test.map(textOf), ...seen]);

/* Practice comes from bAbI's validation part, and only from kinds whose answer always stands in the story, because the
   map can say no other. */
const pool = babi(`${folder}/babi/valid.jsonl`, { used });
const inStory = kind => pool.every(p => p.kind !== kind || p.answerIn === 'in the story');
const practice = sample(
  pool.filter(p => inStory(p.kind) && !taken.has(textOf(p))),
  EACH,
  22
);

const kinds = [...new Set(test.map(p => p.kind))];
const row = p => ({
  kind: kinds.indexOf(p.kind),
  text: p.text,
  story: p.set === 'bAbI' ? undefined : p.story.map(s => s[0]),
  ask: p.ask,
  answer: p.answer,
  options: p.options
});
const lines = list => list.map(p => JSON.stringify(row(p))).join(',\n');
const about = kinds.map(kind => {
  const p = test.find(q => q.kind === kind);
  const inIt = test.filter(q => q.kind === kind).every(q => q.answerIn === 'in the story');
  return { name: kind.replace(/^\d+\. /, ''), from: p.set, yesNo: p.answerIn === 'yes or no', inStory: inIt };
});
writeFileSync(
  new URL('public-puzzles.json', import.meta.url),
  `{"kinds":${JSON.stringify(about, null, 1)},\n"test":[\n${lines(test)}\n],\n"practice":[\n${lines(practice)}\n]}\n`
);
console.log(test.length, 'to test,', practice.length, 'to practise');
