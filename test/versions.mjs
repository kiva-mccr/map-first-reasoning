// A map saved by any older page, or by this one, opens. Versions are text from 2.10 on, because as a number 2.10 is
// 2.1. node test/versions.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { read } from '../parts.mjs';

const E = new Function(read('src/engine.js') + '\nreturn { newMap, loadMap, VERSION, READS };')();
const page = readFileSync(new URL('../src/page.html', import.meta.url), 'utf8');
const saved = version => JSON.stringify({ ...E.newMap(3), version });
for (const v of E.READS) assert.equal(E.loadMap(saved(v)).version, E.VERSION, `a map from ${v}`);
assert.equal(typeof E.VERSION, 'string');
assert.ok(E.READS.includes(E.VERSION) && E.READS.includes(2.1));
assert.throws(() => E.loadMap(saved('2.99')), /saved by version 2\.99/);
assert.throws(() => E.loadMap(saved('<b>')), /saved by version \?/);
assert.ok(
  page.includes(`version ${E.VERSION}</span>`) && page.includes(`<title>Map-First Reasoning v${E.VERSION}</title>`),
  'the page says its own version'
);
console.log(`PASS maps from ${E.READS.length} versions open in ${E.VERSION}`);
