// Throws out "facts" that are copied paragraphs, so they can't flatter the score. node short.mjs <facts.json> <out.json>
import { readFileSync, writeFileSync } from 'node:fs';
const MOST = 25, list = JSON.parse(readFileSync(process.argv[2], 'utf8')), words = f => f.split(/\s+/).length;
const all = list.flatMap(d => d.facts), long = all.filter(f => words(f) > MOST).length;
writeFileSync(process.argv[3], JSON.stringify(list.map(d => ({ ...d, facts: d.facts.filter(f => words(f) <= MOST) })), null, 1));
console.log('facts', all.length, 'thrown out', long, 'words a fact', (all.filter(f => words(f) <= MOST).reduce((n, f) => n + words(f), 0) / (all.length - long)).toFixed(1));
