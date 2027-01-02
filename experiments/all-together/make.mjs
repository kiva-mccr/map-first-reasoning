// Writes the page into a folder: node make.mjs <folder>. It runs with start-two-llms.bat, which make.mjs of llm-into-map writes.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { source } from './load.mjs';
import { rooms } from '../llm-into-map/stories.mjs';
const here = f => readFileSync(new URL(f, import.meta.url), 'utf8');
const to = process.argv[2] ?? 'dist';
mkdirSync(to, { recursive: true });
const put = { rooms: JSON.stringify(rooms).replace(/</g, '\\u003c'), trial: source, page: here('../llm-into-map/shared.js') + here('page.js') };
writeFileSync(`${to}/all-together.html`, here('page.html').replace(/\/\*\{\{(\w+)\}\}\*\//g, (_, k) => put[k]));
console.log('written to', to);
