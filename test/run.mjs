// Runs the page's own tests without a browser, several at a time: npm test, or npm test -- learning swap
// Fails if a result differs from test/known-failures.json, in either direction.
import { appendFileSync, readFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { read } from '../parts.mjs';

const TESTS = new Function(read('src/engine.js') + read('src/tests.js') + '\nreturn TESTS;')().filter(
  t => t.needs !== 'model'
);

if (!isMainThread) {
  const { pass, says, bars = [] } = await TESTS.find(t => t.id === workerData).run({ id: null }, () => {});
  parentPort.postMessage({
    pass,
    says: [says, ...bars.map(([name, v]) => `${name} ${Math.round(v * 100)}%.`)].join(' ')
  });
} else {
  const known = JSON.parse(readFileSync(new URL('known-failures.json', import.meta.url), 'utf8'));
  const asked = process.argv.slice(2);
  const ids = TESTS.map(t => t.id);
  const unknown = [...asked, ...Object.keys(known)].filter(id => !ids.includes(id));
  if (unknown.length) {
    console.error(`No such test: ${unknown.join(', ')}. The tests are: ${ids.join(', ')}.`);
    process.exit(1);
  }

  const run = id =>
    new Promise(done => {
      const worker = new Worker(new URL(import.meta.url), { workerData: id });
      worker.once('message', done);
      worker.once('error', e => done({ pass: false, broke: true, says: `The test itself broke: ${e.message}` }));
    });
  const tests = asked.length ? TESTS.filter(t => asked.includes(t.id)) : TESTS;
  const queue = [...tests].reverse();
  const results = {}; // the slowest tests are the last ones, so they start first
  await Promise.all(
    Array.from({ length: availableParallelism() }, async () => {
      for (let t; (t = queue.shift());) {
        const r = (results[t.id] = await run(t.id));
        const expected = !(t.id in known);
        if (r.pass === null) {
          r.label = 'Recorded';
          console.log(`Recorded: ${t.name} (${t.id}). ${r.says}`);
          continue;
        }
        r.label = r.broke
          ? 'BROKE'
          : r.pass === expected
            ? r.pass
              ? 'Pass'
              : 'Known failure'
            : r.pass
              ? 'NOW PASSES'
              : 'FAIL';
        console.log(`${r.label}: ${t.name} (${t.id}). ${r.says}`);
      }
    })
  );

  const wrong = tests.filter(t => !['Pass', 'Known failure', 'Recorded'].includes(results[t.id].label));
  const passed = tests.filter(t => results[t.id].pass).length;
  const now = wrong.filter(t => results[t.id].label === 'NOW PASSES').map(t => t.id);
  const summary = `${passed} of ${tests.length} pass, ${tests.filter(t => results[t.id].label === 'Known failure').length} known to fail, ${tests.filter(t => results[t.id].label === 'Recorded').length} only recorded, ${wrong.length} unexpected.`;
  console.log(`\n${summary}`);
  if (now.length) console.log(`Now passing, so take out of test/known-failures.json: ${now.join(', ')}.`);
  if (process.env.GITHUB_STEP_SUMMARY)
    appendFileSync(
      process.env.GITHUB_STEP_SUMMARY,
      [
        `**${summary}**`,
        '',
        '| | Test | Result |',
        '| --- | --- | --- |',
        ...tests.map(
          t => `| ${results[t.id].label} | ${t.name} | ${results[t.id].says}${known[t.id] ? ` *${known[t.id]}*` : ''} |`
        ),
        ''
      ].join('\n')
    );
  process.exit(wrong.length ? 1 : 0);
}
