// The public test in a real browser, with a stand-in for the model: node views/check-public.cjs dist/thought-map.html
// [folder for screenshots]. The LLM alone and the maps take the test, a pause changes nothing, and the table, the saved
// file and the person's own map are right.
const { launch, standIn, url } = require('./browser.cjs');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const shots = process.argv[3];
const PLAN = {
  plan: 'thought-map',
  replace: true,
  jobs: [
    {
      kind: 'public',
      ask: 'How good is the map on puzzles nobody here wrote?',
      model: 'Qwen3-0.6B',
      each: 1,
      maps: 1,
      passes: 1,
      shared: { thinking: 'on', settled: 'on' }
    }
  ]
};
/* The usual stand-in only answers in a given shape. The LLM alone is asked for free text, so there it says "yes". */
const freeText = () => {
  const make = window.makeEngine;
  window.__free = [];
  window.makeEngine = async (...a) => {
    const e = await make(...a);
    const { create } = e.chat.completions;
    e.chat.completions.create = async q => {
      if (q.response_format) return create(q);
      window.__asked++;
      window.__free.push(q.max_tokens);
      return {
        choices: [{ message: { content: q.max_tokens > 100 ? 'It says so.\nAnswer: yes' : 'yes' } }],
        usage: {}
      };
    };
    return e;
  };
};
(async () => {
  const b = await launch({ gpu: true });
  const open = async (size = { width: 1366, height: 900 }) => {
    const c = await b.newContext({ viewport: size });
    const p = await c.newPage();
    p.setDefaultTimeout(60000);
    p.bad = [];
    p.on('pageerror', e => p.bad.push(e.message));
    await load(p);
    return p;
  };
  const load = async p => {
    await p.goto(url);
    await p.waitForFunction(() => window.__state && document.querySelectorAll('#qlist li').length);
    await p.evaluate(standIn);
    await p.evaluate(freeText);
  };
  const add = async p => {
    await p.fill('#qplan', JSON.stringify(PLAN));
    await p.click('#qadd');
    await p.waitForFunction(() => /1 job added/.test(document.getElementById('qnote').textContent));
  };
  const idle = p => p.waitForFunction(() => !window.__state().running);
  const finish = async p => {
    await p.waitForFunction(() => window.__state().queue[0].state === 'done', null, { timeout: 400000 });
    await idle(p);
  };
  const job = p => p.evaluate(() => window.__state().queue[0]);
  const bits = j => j.sides.map(s => s.maps.map(m => [m.seed, m.first, m.test]));
  const table = p =>
    p.evaluate(() =>
      [...document.querySelectorAll('#qpublic tbody tr')].map(r => [...r.children].map(c => c.textContent))
    );

  const whole = async () => {
    const p = await open();
    const own = await p.evaluate(() => JSON.stringify(window.__state().map));
    await add(p);
    assert.deepEqual(
      (await table(p)).map(r => r.slice(1)),
      Array(4).fill(['–', '–', '–'])
    );
    if (shots) await p.screenshot({ path: `${shots}/public-waiting.png` });
    await p.evaluate(() => {
      const ids = ['qnow', 'qpublic', 'qpublicnote', 'qlist', 'qplan', 'hmodel'];
      const at = () =>
        ids
          .map(id => document.getElementById(id).getBoundingClientRect())
          .map(r => [r.top + scrollY, r.height].map(Math.round))
          .join();
      window.__at = new Set([at()]);
      const look = () => {
        window.__at.add(at());
        requestAnimationFrame(look);
      };
      look();
    });
    await p.click('#qgo');
    await finish(p);
    const plain = await job(p);
    assert.deepEqual(
      plain.sides.flatMap(s => s.maps.map(m => [m.first.length, m.test.length])),
      [
        [0, 23],
        [0, 23],
        [320, 23],
        [520, 23]
      ],
      'every side practises its own puzzles and takes the whole test'
    );
    assert.deepEqual(await p.evaluate(() => [...new Set(window.__free)]), [24, 400]);
    assert.equal(plain.sides[0].maps[0].test, plain.sides[1].maps[0].test, 'the same answers are scored the same');
    assert.ok(plain.sides[0].maps[0].test.includes('1') && plain.sides[0].maps[0].test.includes('0'));
    assert.equal(await p.evaluate(() => window.__at.size), 1, 'nothing jumps while it runs');
    const rows = await table(p);
    assert.ok(
      rows.every(r => r.slice(1).every(v => v !== '–')),
      JSON.stringify(rows)
    );
    assert.match(await p.textContent('#qnow'), /ahead|level/);
    assert.match(await p.textContent('#qleft'), /All done/);
    if (shots) await p.screenshot({ path: `${shots}/public-done.png` });
    const [d] = await Promise.all([p.waitForEvent('download'), p.click('#qsave')]);
    const saved = fs
      .readFileSync(await d.path(), 'utf8')
      .trim()
      .split('\n')
      .map(l => JSON.parse(l));
    assert.equal(saved.filter(r => r.type === 'alone').length, 46);
    assert.equal(saved.filter(r => r.type === 'puzzle' && r.part === 'test').length, 46);
    assert.equal(saved.filter(r => r.type === 'map').length, 2);
    for (const [i, s] of plain.sides.entries())
      if (i > 1)
        assert.equal(
          saved
            .filter(r => r.type === 'puzzle' && r.part === 'test' && r.side === s.name)
            .map(r => +r.right)
            .join(''),
          s.maps[0].test,
          'the file scores the map as the table does'
        );
    await p.click('#ownmap');
    assert.equal(await p.evaluate(() => JSON.stringify(window.__state().map)), own, 'my own map is untouched');
    assert.deepEqual(p.bad, []);
    console.log('PASS the public test, its table and its saved file');
    return bits(plain);
  };

  /* paused while the LLM answers and while a map practises, with the page closed in between */
  const paused = async () => {
    const q = await open();
    await add(q);
    for (const [side, part] of [
      [1, 'test'],
      [3, 'first']
    ]) {
      await q.click('#qgo');
      await q.waitForFunction(([i, k]) => window.__state().queue[0].sides[i].maps[0]?.[k].length > 5, [side, part], {
        timeout: 400000
      });
      await q.click('#qgo');
      await idle(q);
      assert.notEqual((await job(q)).state, 'done');
      await load(q);
    }
    if (shots) await q.screenshot({ path: `${shots}/public-paused.png` });
    await q.click('#qgo');
    await finish(q);
    assert.deepEqual(q.bad, []);
    return bits(await job(q));
  };
  const [plain, broken] = await Promise.all([whole(), paused()]);
  assert.deepEqual(broken, plain, 'pausing and closing the page changes no result');
  console.log('PASS pausing and closing');

  const small = await open({ width: 390, height: 844 });
  await add(small);
  assert.ok(await small.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'it fits a phone');
  if (shots) await small.screenshot({ path: `${shots}/public-phone.png` });
  console.log('PASS it fits a phone');
  await b.close();
})().catch(e => {
  console.error(e);
  process.exit(1);
});
