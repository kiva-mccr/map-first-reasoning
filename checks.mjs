// Runs every check, several at a time: npm run checks. Or only a part: npm run checks -- tests (no browser), or npm run
// checks -- page (in a real browser).
// It finds the checks by their names, test/*.mjs and views/check-*.cjs, so a new one needs no entry anywhere.
import { spawn } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { availableParallelism } from 'node:os';

const part = process.argv[2];
if (part && !['tests', 'page'].includes(part)) {
  console.error('Name nothing for every check, or one part: tests or page.');
  process.exit(1);
}

const started = Date.now();
const failed = [];
let count = 0;
const seconds = since => Math.round((Date.now() - since) / 1000);

/* Runs one check. What it says is shown only if it fails. After ten minutes it counts as stuck. */
const check = (args, env = {}) =>
  new Promise(done => {
    const name = [...Object.entries(env).map(([k, v]) => `${k}=${v}`), 'node', ...args].join(' ');
    const since = Date.now();
    let says = '';
    const child = spawn(process.execPath, args, {
      env: { ...process.env, ...env },
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: 600_000
    });
    for (const s of [child.stdout, child.stderr])
      s.setEncoding('utf8').on('data', t => {
        says += t;
      });
    child.on('close', (code, signal) => {
      count++;
      if (code !== 0) failed.push(name);
      console.log(
        `${code === 0 ? 'Pass' : 'FAIL'}: ${name}, ${seconds(since)} s${code === 0 ? '' : `${signal ? `, stopped by ${signal}` : ''}\n${says}`}`
      );
      done(code === 0);
    });
  });
const inLanes = (lanes, list) =>
  Promise.all(
    Array.from({ length: lanes }, async () => {
      for (let c; (c = list.shift());) await check(...c);
    })
  );
const slowFirst = (names, slow) => [...slow.filter(n => names.includes(n)), ...names.filter(n => !slow.includes(n))];

/* The scripts write over the puzzle files that other checks read, so this runs alone and first. */
async function puzzleFiles() {
  const all = () =>
    readdirSync('packs')
      .filter(f => f.endsWith('.json'))
      .map(f => [f, readFileSync(`packs/${f}`, 'utf8')]);
  const before = new Map(all());
  for (const script of ['packs/make-harder.mjs', 'packs/make-thinking.mjs', 'packs/make-rooms.mjs'])
    await check([script]);
  const changed = all()
    .filter(([f, text]) => before.get(f) !== text)
    .map(([f]) => f);
  count++;
  if (changed.length) failed.push('the puzzle files');
  console.log(
    changed.length
      ? `FAIL: the scripts wrote these puzzle files differently: ${changed.join(', ')}`
      : 'Pass: the puzzle files are what their scripts write'
  );
}

const half = Math.max(1, Math.floor(availableParallelism() / 2));
const jobs = [];
if (part !== 'page') await puzzleFiles();
if (part !== 'tests') await check(['format.mjs', 'check']);
if (part === 'tests' || (await check(['build.mjs']))) {
  if (part !== 'page')
    jobs.push(
      inLanes(
        half,
        slowFirst(
          readdirSync('test').filter(f => f.endsWith('.mjs')),
          ['run.mjs', 'same.mjs']
        ).map(f => [[`test/${f}`]])
      )
    );
  if (part !== 'tests') {
    const views = slowFirst(
      readdirSync('views').filter(f => /^check-.*\.cjs$/.test(f)),
      ['check-queue.cjs', 'check-meaning.cjs', 'check-steady.cjs', 'check-lifeline.cjs']
    ).map(f => [[`views/${f}`, 'dist/thought-map.html']]);
    // this one runs twice: without a model, and with a stand-in for it
    jobs.push(inLanes(half, [[['views/check-steady.cjs', 'dist/thought-map.html'], { TABLE: 1 }], ...views]));
  }
}
await Promise.all(jobs);
console.log(
  `\n${count - failed.length} of ${count} pass, in ${seconds(started)} s.${failed.length ? ` Failed: ${failed.join('; ')}.` : ''}`
);
process.exit(failed.length ? 1 : 0);
