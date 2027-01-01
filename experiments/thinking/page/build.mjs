// Builds the page. node page/build.mjs <data folder> <out.html>. The stories come from the data folder and are not in the repository.
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
import { even } from '../common.mjs';
import { fair, kin, kinLast } from '../kin.mjs';
const [dir, out, stand] = process.argv.slice(2), here = new URL('.', import.meta.url).pathname, fine = fair(dir), slim = ({ id, hops, story, ask, question, answer }) => ({ id, hops, story, ask, question, answer });
// The first 20 of each length went into the test in the lab, so the page gets the next ten: a test of its own.
const lab = new Set(even(kinLast(dir), p => p.hops, 20, 11, fine).map(p => p.id));
const practice = even(kin(dir, 'train'), p => p.hops, 125, 7, fine), test = even(kinLast(dir), p => p.hops, 10, 11, p => fine(p) && !lab.has(p.id)), old = new Set([...practice, ...test].map(p => p.id));
// Added after the first run: that gave a map 200 practice stories and the lab 400. Now it is 400 here too, with new questions for the test, all of 4 steps or more.
const more = { practice: even(kin(dir, 'train'), p => p.hops, 250, 7, fine).filter(p => !old.has(p.id)), test: even(kinLast(dir), p => p.hops, 12, 11, p => fine(p) && p.hops > 3 && !lab.has(p.id) && !old.has(p.id)) };
const data = { version: 1, practice: practice.map(slim), test: test.map(slim), more: { practice: more.practice.map(slim), test: more.test.map(slim) } };
// A third argument puts a stand-in in the place of the LLMs, for trying the page on a computer without a graphics chip.
const plugins = stand ? [{ name: 'stand-in', setup: b => b.onResolve({ filter: /\/llms\.mjs$/ }, () => ({ path: stand })) }] : [];
const js = (await build({ entryPoints: [here + 'app.mjs'], bundle: true, minify: true, format: 'esm', platform: 'browser', write: false, charset: 'ascii', logLevel: 'warning', inject: [here + 'folder.mjs'], plugins })).outputFiles[0].text;
if (js.includes('<!--')) throw new Error('A library holds text that would end the script it sits in.');
const put = (s, a, b) => s.replace(a, () => b);
let page = readFileSync(here + 'page.html', 'utf8');
page = put(page, '/*FONTS*/', readFileSync(here + '../../../src/fonts.css', 'utf8'));
page = put(page, '/*DATA*/', JSON.stringify(data).replace(/</g, '\\u003c'));
page = put(page, '/*APP*/', js.replace(/<\/script/g, '<\\/script'));
writeFileSync(out, page);
console.log((page.length / 1e6).toFixed(1), 'MB', data.practice.length, '+', data.more.practice.length, 'practice', data.test.length, '+', data.more.test.length, 'test', Object.entries([...data.test, ...data.more.test].reduce((a, p) => ({ ...a, [p.hops]: (a[p.hops] ?? 0) + 1 }), {})).join(' '));
