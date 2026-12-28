/* How sure an answer is, in a real browser with a stand-in for the model: both switches start off and only work in
   Lifeline, the line stands under the answer, a press shows the reasons, and a queue keeps the numbers.
   node views/check-sure.cjs dist/thought-map.html [folder for screenshots] */
const assert = require('node:assert/strict');
const { launch, standIn, url } = require('./browser.cjs');
(async () => {
  const shots = process.argv[3];
  const b = await launch({ gpu: true });
  const p = await b.newPage({ viewport: { width: 1366, height: 900 } });
  const bad = [];
  p.setDefaultTimeout(90000);
  p.on('pageerror', e => bad.push(e.message));
  await p.goto(url);
  await p.waitForFunction(() => window.__state && document.querySelector('#setups input:checked'));
  await p.evaluate(standIn);
  const idle = () => p.waitForFunction(() => !window.__state().running);
  assert.ok((await p.isDisabled('#whole')) && (await p.isDisabled('#howsure')), 'only for Lifeline');
  await p.click('input[value="Lifeline"]');
  assert.deepEqual([await p.inputValue('#whole'), await p.inputValue('#howsure')], ['off', 'off'], 'off to start');
  await p.click('#loadmodel');
  await p.waitForFunction(() => window.__state().ready);
  await p.click('#one');
  await idle();
  assert.equal(await p.locator('#thread .sure').count(), 0, 'nothing is said while it is off');
  await p.evaluate(() => {
    document.getElementById('switches').open = true;
  });
  await p.selectOption('#howsure', 'on');
  await p.selectOption('#whole', 'on');
  const seen = new Set();
  for (let i = 0; i < 40 && seen.size < 2; i++) {
    await p.click('#one');
    await idle();
    const odds = await p.evaluate(() => window.__state().th.odds);
    if (!odds) continue;
    const kind = odds.chance < 0.5 ? 'not sure' : 'sure';
    if (seen.has(kind)) continue;
    seen.add(kind);
    const line = p.locator('#thread .sure').first();
    assert.equal(await p.locator('#thread .sure').count(), 1);
    assert.match(await line.textContent(), kind === 'sure' ? /^About \d+% sure\.$/ : /^I’m not sure\./);
    const answer = p.locator('#thread li', { has: p.locator('.sure') });
    await answer.locator('.say').click();
    assert.match(await p.textContent('#thread .sure.why'), / rests on .* story\.$/, 'a press shows why');
    if (shots)
      await p
        .locator('.views > section')
        .nth(1)
        .screenshot({ path: `${shots}/${kind.replace(' ', '-')}.png` });
    await answer.locator('.say').click();
    assert.equal(await p.locator('#thread .sure.why').count(), 0);
  }
  assert.equal(seen.size, 2, 'it was sure of some answers and not of others: ' + [...seen]);

  const side = (name, set) => ({ name, set: { fills: 'stuck', steps: 'all', thinking: 'on', settled: 'on', ...set } });
  const plan = {
    plan: 'thought-map',
    replace: true,
    jobs: [
      {
        ask: 'Does filling in only what the story says help?',
        model: 'Qwen3-1.7B',
        puzzles: 'easy',
        maps: 1,
        passes: 1,
        sides: [side('Free', { howsure: 'on' }), side('Story only', { howsure: 'on', whole: 'on' })]
      }
    ]
  };
  await p.fill('#qplan', JSON.stringify(plan));
  await p.click('#qadd');
  await p.click('#qgo');
  await p.waitForFunction(() => window.__state().queue.every(j => j.state === 'done') && !window.__state().running);
  const sides = await p.evaluate(() => window.__state().queue.at(-1).sides);
  for (const { maps } of sides) {
    const { sure, fresh } = maps[0];
    const [n, right] = [0, 1].map(k => sure.fresh.reduce((s, five) => s + five[k], 0));
    assert.ok(n > 0 && n <= fresh.length, 'the results hold how sure it was');
    assert.equal(right, [...fresh].filter(x => x === '1').length);
  }
  assert.deepEqual(bad, []);
  await b.close();
  console.log('PASS how sure an answer is: shown, explained on a press, and kept in the results of a queue');
})().catch(e => {
  console.error(e);
  process.exit(1);
});
