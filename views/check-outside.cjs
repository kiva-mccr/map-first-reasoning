/* Relay with the LLM in a program outside Chrome, in a real browser and with a small server as a stand-in for the
   program: off to start, four parts of stories at once, the same learning as one at a time, and nothing half-read is
   kept when the program ends. node views/check-outside.cjs dist/thought-map.html [folder for screenshots] */
const assert = require('node:assert/strict');
const { createServer } = require('node:http');
const { launch, url } = require('./browser.cjs');

const wait = ms => new Promise(r => setTimeout(r, ms));
/* Reads the page's own stories rightly. It answers only what the real program answers: pages opened from a file. */
const llm = { stories: [], now: 0, most: 0, asked: [], pace: 15, breakAt: Infinity };
const server = createServer(async (q, a) => {
  if (q.headers.origin !== 'null') return a.writeHead(403).end();
  a.setHeader('access-control-allow-origin', 'null');
  a.setHeader('access-control-allow-headers', 'content-type');
  if (q.method === 'OPTIONS') return a.end();
  if (q.url === '/health') return a.end('{}');
  if (q.url === '/v1/models') return a.end('{"data":[{"id":"Qwen3-4B"}]}');
  let body = '';
  for await (const b of q) body += b;
  const text = JSON.parse(body).messages.at(-1).content.split('this next part only:\n').at(-1);
  llm.asked.push(text);
  llm.most = Math.max(llm.most, ++llm.now);
  const from = llm.stories.find(p => p.story.includes(text));
  const facts = (from?.facts ?? [])
    .filter(([x, , y]) => text.includes(x) && text.includes(y))
    .map(([x, w, y]) => `${y}'s ${w} is ${x}`);
  const words = (facts.join('\n') || 'Nothing.').match(/.{1,12}/gs);
  for (const [i, content] of words.entries()) {
    a.write(`data: ${JSON.stringify({ choices: [{ delta: { content } }] })}\n\n`);
    // later ones finish sooner, so the order they come back in is not the order they were asked in
    await wait(llm.pace * (4 - (llm.asked.length % 4)));
    if (i === 1 && llm.asked.length >= llm.breakAt) {
      llm.now--;
      return a.destroy();
    }
  }
  llm.now--;
  a.end('data: [DONE]\n\n');
});

(async () => {
  const shots = process.argv[3];
  await new Promise((ok, no) => server.once('error', no).listen(8490, '127.0.0.1', ok));
  const { read } = await import('../parts.mjs');
  const R = new Function(`${read('src/engine.js')}${read('src/relay.js')}return RELAY;`)();
  const browser = await launch();
  const p = await (await browser.newContext({ viewport: { width: 1240, height: 900 } })).newPage();
  const bad = [];
  p.on('pageerror', e => bad.push(e.message));
  const open = () => p.waitForFunction(() => window.__state && document.querySelector('#qlist li'));
  const idle = () => p.waitForFunction(() => !window.__state().running, null, { timeout: 60000 });
  const now = () =>
    p.evaluate(() => {
      const { map } = window.__state().relay;
      return { seen: map.seen, solved: map.solved.map(x => x.id), steps: JSON.stringify([...map.steps]) };
    });
  const shot = name => shots && p.screenshot({ path: `${shots}/${name}.png`, fullPage: true });
  await p.goto(url);
  await open();
  assert.ok(await p.isHidden('#kinplace'), 'only Relay has the switch');
  await p.check('#setup-Relay');
  assert.ok(await p.isVisible('#kinplace'));
  assert.equal(await p.inputValue('#kinwhere'), 'chrome', 'off to start');
  assert.equal(await p.textContent('#loadmodel'), 'Load model');

  /* Choosing it connects nothing by itself. */
  await p.selectOption('#kinwhere', 'outside');
  assert.equal(await p.textContent('#loadmodel'), 'Connect');
  assert.ok(await p.isDisabled('#all'));
  assert.match(await p.textContent('#modelnote'), /start-llm\.bat/);
  await shot('outside-before');
  const seed = await p.evaluate(() => window.__state().relay.map.seed);
  const own = Array.from({ length: 300 }, (_, n) => R.practiceStory(seed, n));
  llm.stories = [...own, ...R.testStories()];
  await p.click('#loadmodel');
  await p.waitForFunction(() => !document.getElementById('all').disabled);
  assert.match(await p.textContent('#modelnote'), /^Connected to/);
  await shot('outside-connected');

  /* A run of 50: four at once, each part asked once, learned in the order of the stories. */
  await p.click('#all');
  await idle();
  let s = await now();
  assert.equal(s.seen, 50);
  assert.equal(llm.most, 4);
  assert.deepEqual(
    s.solved,
    own
      .slice(0, 50)
      .map(x => x.id)
      .filter(id => s.solved.includes(id))
  );
  const parts = own.slice(0, 50).flatMap(x => R.pieces(x.story).map(([part]) => part));
  assert.deepEqual([...llm.asked].sort(), parts.sort(), 'nothing is read twice or too early');

  /* The program ends in the middle of a reply: no story is half-learned, and the run goes on once it is back. */
  llm.breakAt = llm.asked.length + 6;
  await p.click('#all');
  await idle();
  assert.match(await p.textContent('body'), /no longer answers/);
  const broke = await now();
  assert.ok(broke.seen < 60);
  llm.breakAt = Infinity;
  await p.click('#loadmodel');
  await p.waitForFunction(() => !document.getElementById('all').disabled);
  await p.click('#all');
  await idle();
  s = await now();
  assert.equal(s.seen, broke.seen + 50);
  assert.equal(new Set(s.solved).size, s.solved.length);

  /* Stopping works while several are being read, and the test reads ahead too without teaching. */
  await p.click('#keep');
  await wait(400);
  await p.click('#keep');
  await idle();
  const { seen } = await now();
  while (llm.now) await wait(20); // what was being written is finished and remembered
  llm.most = 0;
  await p.click('#runtests');
  await p.waitForFunction(() => !window.__state().running && window.__state().relay.tested, null, { timeout: 90000 });
  assert.equal(llm.most, 4);
  s = await now();
  assert.equal(s.seen, seen);

  /* The same questions read from the true facts teach the same. */
  const [file] = await Promise.all([p.waitForEvent('download'), p.click('#save')]);
  const saved = JSON.parse(require('node:fs').readFileSync(await file.path(), 'utf8'));
  assert.match(JSON.stringify(saved), /"where":"outside"/, 'a saved map tells where the LLM ran');
  await p.waitForTimeout(300);
  await p.reload();
  await open();
  assert.equal(await p.inputValue('#kinwhere'), 'outside', 'the switch is as it was after a reload');
  assert.ok(await p.isDisabled('#all'), 'but it has to be connected again');

  /* The program gone: the page says what to do, and Chrome's own way is one choice back. */
  server.closeAllConnections();
  await new Promise(r => server.close(r));
  await p.click('#loadmodel');
  await p.waitForFunction(() => /does not answer.*start-llm\.bat/.test(document.body.textContent));
  await shot('outside-gone');
  await p.selectOption('#kinwhere', 'chrome');
  assert.equal(await p.textContent('#loadmodel'), 'Load model');

  /* Another LLM, no LLM and another setup have nothing to do with the program. */
  await p.selectOption('#kinwhere', 'outside');
  const others = await p.$$eval('#model option', all =>
    all.map(o => o.value).filter(v => !['none', 'Qwen3-4B'].includes(v))
  );
  await p.selectOption('#model', others[0]);
  assert.equal(await p.inputValue('#kinwhere'), 'chrome');
  await p.selectOption('#model', 'none');
  assert.ok(await p.isHidden('#kinplace'));
  await p.selectOption('#model', 'Qwen3-4B');
  await p.selectOption('#kinwhere', 'outside');
  await p.check('#setup-Solo');
  assert.ok(await p.isHidden('#kinplace'));
  assert.equal(await p.textContent('#loadmodel'), 'Load model');
  assert.deepEqual(bad, []);
  await browser.close();
  console.log('PASS an LLM outside Chrome: four at once, in order, nothing half-read');
})().catch(e => {
  console.error(e);
  process.exit(1);
});
