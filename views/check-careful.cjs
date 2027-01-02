/* Careful reading in Relay, in a real browser and with a stand-in for the LLM that misreads on a first reading: off to
   start, nothing read again while it is off, misread places put right while it is on, and kept after a reload.
   node views/check-careful.cjs dist/thought-map.html [folder for screenshots] */
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { createServer } = require('node:http');
const { launch, url } = require('./browser.cjs');

/* It reads rightly what it gets by itself. In a whole story it leaves out the last two facts. */
let stories = [];
const asked = [];
const server = createServer(async (q, a) => {
  a.setHeader('access-control-allow-origin', 'null');
  a.setHeader('access-control-allow-headers', 'content-type');
  if (q.method === 'OPTIONS') return a.end();
  if (q.url === '/health') return a.end('{}');
  if (q.url === '/v1/models') return a.end('{"data":[{"id":"Qwen3-4B"}]}');
  let body = '';
  for await (const b of q) body += b;
  const text = JSON.parse(body).messages.at(-1).content.split('this next part only:\n').at(-1);
  const from = stories.find(p => p.story.includes(text));
  const facts = from.facts.filter(([x, , y]) => text.includes(x) && text.includes(y));
  const first = from.starts.includes(text);
  asked.push(first ? 'first' : 'again');
  const content =
    (first ? facts.slice(0, -2) : facts).map(([x, w, y]) => `${y}'s ${w} is ${x}`).join('\n') || 'Nothing.';
  a.end(`data: ${JSON.stringify({ choices: [{ delta: { content } }] })}\n\ndata: [DONE]\n\n`);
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
  const connect = async () => {
    await p.click('#loadmodel');
    await p.waitForFunction(() => !document.getElementById('all').disabled);
  };
  const run = async () => {
    await p.click('#all');
    await p.waitForFunction(() => !window.__state().running, null, { timeout: 60000 });
    return p.evaluate(() => window.__state().relay.map.solved);
  };
  const found = solved => {
    const has = solved.map(x => {
      const all = stories.find(s => s.id === x.id).facts.map(String);
      return all.filter(f => x.facts.map(String).includes(f)).length / all.length;
    });
    return has.reduce((a, b) => a + b, 0) / has.length;
  };
  await p.goto(url);
  await open();
  await p.click('#switches summary');
  assert.ok(await p.isDisabled('#kincareful'), 'only for Relay');
  await p.check('#setup-Relay');
  assert.equal(await p.inputValue('#kincareful'), 'off', 'off to start');
  await p.selectOption('#kinwhere', 'outside');
  const seed = await p.evaluate(() => window.__state().relay.map.seed);
  stories = Array.from({ length: 300 }, (_, n) => R.practiceStory(seed, n)).map(s => ({
    ...s,
    starts: R.pieces(s.story).map(([part]) => part)
  }));
  await connect();

  const before = await run();
  assert.ok(!asked.includes('again'));
  assert.ok(found(before) < 0.7);

  await p.selectOption('#kincareful', 'on');
  assert.match(await p.textContent('#setupnote'), /“Careful reading” changed/);
  const after = (await run()).slice(before.length);
  assert.ok(asked.includes('again'));
  assert.ok(found(after) > 0.9, `${found(after)} of the facts found`);
  if (shots) await p.screenshot({ path: `${shots}/careful.png`, fullPage: true });

  const [file] = await Promise.all([p.waitForEvent('download'), p.click('#save')]);
  const { settings } = JSON.parse(readFileSync(await file.path(), 'utf8'));
  assert.deepEqual(
    [settings[0].careful, settings.at(-1).careful],
    ['off', 'on'],
    'a saved map tells from when it was on'
  );
  await p.waitForTimeout(300);
  await p.reload();
  await open();
  assert.equal(await p.inputValue('#kincareful'), 'on', 'as it was after a reload');

  await p.selectOption('#model', 'none');
  assert.ok(await p.isDisabled('#kincareful'), 'without an LLM nothing is misread');
  assert.deepEqual(bad, []);
  await browser.close();
  server.closeAllConnections();
  server.close();
  console.log(
    `PASS careful reading: ${Math.round(100 * found(before))}% of the facts without it, ${Math.round(100 * found(after))}% with it`
  );
})().catch(e => {
  console.error(e);
  process.exit(1);
});
