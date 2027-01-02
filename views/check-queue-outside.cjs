/* The queue with its LLM in a program outside Chrome, in a real browser and with a small server as a stand-in for the
   program: off to start, sentence rules sent along, a pause loses nothing, and one job never mixes two copies of an LLM.
   node views/check-queue-outside.cjs dist/thought-map.html [folder for screenshots] */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { createServer } = require('node:http');
const { launch, standIn, url } = require('./browser.cjs');

/* Writes the first thing the sentence rule allows, as the stand-in for Chrome's LLM does. */
const say = rule => {
  const lines = Object.fromEntries(rule.split('\n').map(l => l.split(' ::= ')));
  const pick = k => (/^".*"/.test(lines[k] ?? '') ? /"([^"]*)"/.exec(lines[k])[1] : 'some words');
  return [...lines.root.matchAll(/"([^"]*)"|(\w+)/g)].map(m => (m[2] ? pick(m[2]) : m[1])).join('');
};
const PORT = 8492; // the page is led here, because check-outside.cjs may be using the real one at the same time
const asked = [];
const server = createServer(async (q, a) => {
  if (q.headers.origin !== 'null') return a.writeHead(403).end();
  a.setHeader('access-control-allow-origin', 'null');
  a.setHeader('access-control-allow-headers', 'content-type');
  if (q.method === 'OPTIONS') return a.end();
  if (q.url === '/health') return a.end('{}');
  if (q.url === '/v1/models') return a.end('{"data":[{"id":"Qwen3-1.7B"}]}');
  let body = '';
  for await (const b of q) body += b;
  const { grammar } = JSON.parse(body);
  asked.push(grammar);
  a.end(`data: ${JSON.stringify({ choices: [{ delta: { content: say(grammar) } }] })}\n\ndata: [DONE]\n\n`);
});
const job = (ask, passes, model = 'Qwen3-1.7B') => ({
  ask,
  model,
  maps: 1,
  passes,
  shared: { fills: 'every' },
  sides: [
    { name: '5 steps', set: { steps: 'few' } },
    { name: '9 steps', set: { steps: 'first' } }
  ]
});

(async () => {
  const shots = process.argv[3];
  const browser = await launch({ gpu: true });
  const p = await (await browser.newContext({ viewport: { width: 1366, height: 900 } })).newPage();
  p.setDefaultTimeout(60000);
  await p.addInitScript(port => {
    const real = window.fetch;
    window.fetch = (at, ...more) => real(typeof at === 'string' ? at.replace(':8490/', `:${port}/`) : at, ...more);
  }, PORT);
  const bad = [];
  p.on('pageerror', e => bad.push(e.message));
  const open = async () => {
    await p.goto(url);
    await p.waitForFunction(() => window.__state && document.querySelector('#qlist li'));
    await p.evaluate(standIn);
  };
  const stopped = () => p.waitForFunction(() => !window.__state().running);
  const queue = () => p.evaluate(() => window.__state().queue);
  const chromeAsked = () => p.evaluate(() => window.__asked);
  const saved = async () => {
    const [file] = await Promise.all([p.waitForEvent('download'), p.click('#qsave')]);
    return fs
      .readFileSync(await file.path(), 'utf8')
      .trim()
      .split('\n')
      .map(l => JSON.parse(l));
  };
  await open();
  assert.equal(await p.inputValue('#qplace'), 'chrome', 'off to start');
  const jobs = [job('A short one?', 1), job('A long one?', 20)];
  await p.fill('#qplan', JSON.stringify({ plan: 'thought-map', replace: true, jobs }));
  await p.click('#qadd');

  // the plan is saved first, and then the page shows it
  await p.waitForFunction(() => /2 jobs added/.test(document.getElementById('qnote').textContent));
  assert.ok(await p.isVisible('#qplace'));

  /* With no program running, the queue says what to start and nothing is lost. */
  await p.selectOption('#qplace', 'outside');
  await p.click('#qgo');
  await p.waitForFunction(() => /stopped/.test(document.getElementById('qnote').textContent));
  await stopped();
  assert.match(await p.textContent('#qnote'), /does not answer.*start-llm-queue\.bat.*press Start/);
  if (shots) await p.screenshot({ path: `${shots}/queue-outside.png`, fullPage: true });

  /* With it, every request goes there. The first job ends, the second is paused halfway. */
  await new Promise((ok, no) => server.once('error', no).listen(PORT, '127.0.0.1', ok));
  await p.click('#qgo');
  await p.waitForFunction(() => {
    const [a, b] = window.__state().queue;
    return a.state === 'done' && b.sides[0].maps[0]?.first.length > 9;
  });
  assert.ok(await p.isDisabled('#qplace'), 'the switch rests while the queue runs');
  await p.click('#qgo');
  await stopped();
  assert.ok(asked.length > 20 && asked.every(Boolean), 'each request brings its sentence rule');
  assert.equal(await chromeAsked(), 0);
  let rows = await saved();
  assert.deepEqual(
    rows.filter(r => r.type === 'job').map(r => [r.state, r.form]),
    [
      ['done', 'outside'],
      ['part done', 'outside']
    ]
  );
  assert.ok(rows.filter(r => r.type === 'puzzle').every(r => r.form === 'outside'));

  /* After a reload it goes on where it was, also if Chrome's faster reading was found to work here. */
  await p.evaluate(
    () =>
      new Promise((ok, no) => {
        const q = indexedDB.open('thought-map-queue');
        q.onsuccess = () => {
          const t = q.result.transaction('state', 'readwrite');
          const s = t.objectStore('state');
          s.get('queue').onsuccess = e => s.put({ ...e.target.result, keeps: { 'Qwen3-1.7B': true } }, 'queue');
          t.oncomplete = () => (q.result.close(), ok());
          t.onerror = no;
        };
      })
  );
  await open();
  assert.equal(await p.inputValue('#qplace'), 'outside', 'the choice is kept');
  const far = async () => (await queue())[1].sides[0].maps[0].first;
  const before = await far();
  await p.click('#qgo');
  await p.waitForFunction(was => window.__state().queue[1].sides[0].maps[0]?.first !== was, before);
  assert.ok((await far()).startsWith(before), 'it did not start over');
  await p.click('#qgo');
  await stopped();

  /* Back in Chrome the job under way starts over, and the finished one stays as it is. */
  const first = JSON.stringify((await queue())[0]);
  const count = asked.length;
  await p.selectOption('#qplace', 'chrome');
  await p.evaluate(() => {
    window.__pace = 20;
  });
  await p.click('#qgo');
  await p.waitForFunction(() => window.__asked > 20);
  await p.click('#qgo');
  await stopped();
  assert.equal(asked.length, count, 'Chrome asks its own LLM, and no answer of the other copy is used');
  assert.equal(JSON.stringify((await queue())[0]), first);
  rows = await saved();
  assert.notEqual(rows.filter(r => r.type === 'job')[1].form, 'outside');
  assert.deepEqual(bad, []);
  await browser.close();
  server.closeAllConnections();
  server.close();
  console.log('PASS the queue with an LLM outside Chrome: its own switch, nothing lost, nothing mixed');
})().catch(e => {
  console.error(e);
  process.exit(1);
});
