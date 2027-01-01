/* Relay in a real browser: its own map learns, thinks and is tested, in 2D and 3D, with and without a stand-in for the
   LLM. Nothing long or held back teaches it, and the other setups' map waits untouched. node views/check-relay.cjs
   dist/thought-map.html [folder for screenshots] */
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { launch, url } = require('./browser.cjs');

/* A stand-in that reads the page's own stories rightly, as a good LLM would, and counts what it was asked. */
function reader() {
  if (window.llmFolder) window.llmFolder.ready = async () => {};
  window.__asked = [];
  window.makeEngine = async id => ({
    loadedModelIdToPipeline: new Map(),
    unload: async () => {},
    chat: {
      completions: {
        create: async q => {
          const text = q.messages.at(-1).content.split('this next part only:\n').at(-1);
          window.__asked.push({ id, text, rule: !!q.response_format });
          // it knows the page's stories, and tells what this part says about the people in it
          const from = window.__stories.find(p => p.story.includes(text));
          const facts = (from?.facts ?? [])
            .filter(([a, , b]) => text.includes(a) && text.includes(b))
            .map(([a, w, b]) => `${b}'s ${w} is ${a}`);
          const words = facts.join('\n') || 'Nothing.';
          return (async function* () {
            for (const part of words.match(/.{1,12}/gs)) {
              if (window.__pace) await new Promise(r => setTimeout(r, window.__pace));
              yield { choices: [{ delta: { content: part } }] };
            }
          })();
        }
      }
    }
  });
}

const PLAN = {
  plan: 'thought-map',
  replace: true,
  jobs: [
    {
      ask: 'Does fading help with no model?',
      puzzles: 'easy',
      maps: 1,
      passes: 1,
      sides: [
        { name: 'Never', set: { fade: 'none' } },
        { name: 'Always', set: { fade: 'all' } }
      ]
    }
  ]
};
(async () => {
  const shots = process.argv[3];
  const browser = await launch({ threeD: true });
  const p = await (await browser.newContext({ viewport: { width: 1240, height: 900 } })).newPage();
  const bad = [];
  p.on('pageerror', e => bad.push(e.message));
  const open = () => p.waitForFunction(() => window.__state && document.querySelector('#qlist li'));
  await p.goto(url);
  await open();
  const now = () =>
    p.evaluate(() => {
      const s = window.__state();
      const r = s.relay;
      return {
        setup: s.settings.setup,
        seen: r?.map.seen,
        solved: r?.map.solved.map(x => x.id),
        hops: r && [...new Set(r.map.solved.map(x => x.hops))].sort(),
        steps: r?.map.steps.size,
        view: r?.view && {
          id: r.view.p.id,
          held: !!r.view.p.held,
          at: r.view.at,
          of: r.view.lines.length,
          done: r.view.done
        },
        other: s.map.puzzlesSeen,
        tested: r?.tested
      };
    });
  const idle = () => p.waitForFunction(() => !window.__state().running, null, { timeout: 60000 });
  const shot = async name => {
    if (shots) await p.screenshot({ path: `${shots}/${name}.png`, fullPage: true });
  };
  await p.click('#one');
  await idle();
  const other = (await now()).other;
  assert.ok(other > 0);

  /* Picking it. Without an LLM it can start at once. */
  const top = () => p.evaluate(() => document.getElementById('hmodel').getBoundingClientRect().top + scrollY);
  const before = await top();
  await p.check('#setup-Relay');
  assert.equal(await top(), before, 'the page does not jump');
  assert.equal(await p.inputValue('#model'), 'Qwen3-4B', 'it starts with the LLM it was tried with');
  assert.ok(await p.isDisabled('#step'), 'an LLM has to be loaded first');
  await p.selectOption('#model', 'none');
  let s = await now();
  assert.deepEqual([s.setup, s.seen, s.steps], ['Relay', 0, 0]);
  await p.evaluate(() => {
    document.getElementById('switches').open = true;
  });
  assert.ok(await p.isDisabled('#hormone'));
  assert.ok(await p.isEnabled('#kindoubt'));
  await shot('relay-new');

  /* One step at a time: it reads, thinks, and has learned once it is done. */
  await p.click('#step');
  await idle();
  s = await now();
  assert.equal(s.seen, 1, 'a map that knows nothing has no answer, and learns from being told');
  assert.match(await p.textContent('#verdict'), /^It found no answer\. The answer is /);
  assert.match(await p.textContent('#kinread'), /^Read as: \w+’s [\w-]+ is \w+/);
  await p.click('#all');
  await idle();
  s = await now();
  assert.ok(s.seen >= 50, `${s.seen} questions`);
  await p.click('#keep');
  await p.waitForFunction(() => window.__state().relay.map.seen > 250, null, { timeout: 60000 });
  await p.click('#keep');
  await idle();
  s = await now();
  assert.deepEqual(s.hops, [2, 3], 'it practises two and three steps only');
  const right = +/(\d+)% of the last 50/.exec(await p.textContent('#scorenote'))[1];
  assert.ok(right >= 60, `${right}% right after ${s.seen} questions`);

  /* The test, which teaches nothing. */
  const learned = s.seen;
  await p.click('#runtests');
  await idle();
  s = await now();
  assert.equal(s.seen, learned);
  assert.equal(s.tested.rows.length, 7);
  assert.ok(!s.solved.some(id => id.startsWith('kin-9002-')), 'no held back question is among the solved ones');
  const share = +/^(\d+)% right on questions longer/.exec(await p.textContent('#testsum'))[1];
  assert.ok(share >= 35, `${share}% right on longer questions`);

  /* A long one by hand: thoughts come one by one, each with how often it is right, and the map stays as it is. */
  await p.selectOption('#kinpuzzle', { index: 20 });
  await p.click('#step');
  await idle();
  for (let i = 0; i < 12 && !(await now()).view.done; i++) {
    await p.click('#step');
    await idle();
  }
  s = await now();
  assert.ok(s.view.held && s.view.done);
  assert.equal(s.seen, learned, 'a question held back teaches nothing');
  assert.match(await p.textContent('#verdict'), /held back, so the map learned nothing/);
  await p.click('[data-word="nephew"]');
  assert.ok((await p.locator('#picked .rules li').count()) > 2, 'a word shows the steps that end in it');
  await shot('relay-2d');
  await p.click('[data-word="nephew"]');

  /* 3D. */
  await p.getByRole('button', { name: '3D', exact: true }).click();
  await p.selectOption('#kinpuzzle', { index: 3 });
  await p.click('#one');
  await idle();
  await p.waitForTimeout(2500);
  const lines = await p.locator('#thread .thought').count();
  assert.equal(lines, (await now()).view.of);
  assert.ok((await p.locator('.vpatterns button:enabled').count()) > 1, 'patterns are found');
  await shot('relay-3d');
  await p.getByRole('button', { name: '2D', exact: true }).click();

  /* Its two switches, and back. */
  await p.selectOption('#kindoubt', 'off');
  assert.equal((await now()).setup, 'own mix');
  assert.match(await p.textContent('#setupnote'), /Relay, but with “Doubts facts that don’t fit the others” changed/);
  await p.waitForTimeout(300);
  await p.reload();
  await open();
  assert.equal(await p.inputValue('#kindoubt'), 'off', 'a switch still shows how it is after a reload');
  await p.evaluate(() => {
    document.getElementById('switches').open = true;
  });
  await p.selectOption('#kindoubt', 'on');
  assert.equal((await now()).setup, 'Relay');

  /* Everything is there again after a reload, and a saved map opens as the same map. */
  const [file] = await Promise.all([p.waitForEvent('download'), p.click('#save')]);
  const saved = readFileSync(await file.path(), 'utf8');
  await p.waitForTimeout(300);
  await p.reload();
  await open();
  s = await now();
  const kept = s;
  assert.deepEqual([s.setup, s.seen, s.other], ['Relay', learned, other]);
  await p.click('#reset');
  await p.waitForFunction(() => window.__state().relay.map.seen === 0);
  await p.setInputFiles('#file', { name: 'map.json', mimeType: 'application/json', buffer: Buffer.from(saved) });
  await p.waitForFunction(() => window.__state().relay.map.seen > 0);
  s = await now();
  assert.deepEqual([s.seen, s.steps, s.solved], [learned, kept.steps, kept.solved]);

  /* Stories from a file. */
  const story = (i, hops) => ({
    id: `mine-${i}`,
    hops,
    story: `Ann${'abcdefghij'[i]} went out with her brother Bob. Bob's wife Cleo stayed in.`,
    ask: [`Ann${'abcdefghij'[i]}`, 'Cleo'],
    question: 'How are they related?',
    answer: 'sister',
    facts: [['Bob', 'brother', `Ann${'abcdefghij'[i]}`]]
  });
  const set = { format: 'relay-stories', name: 'Mine', practice: [0, 1, 2].map(i => story(i, 2)), test: [story(5, 4)] };
  await p.setInputFiles('#file', {
    name: 'stories.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(set))
  });
  await p.waitForFunction(() => window.__state().relay.set === 'Mine');
  await p.click('#all');
  await idle();
  s = await now();
  assert.equal(s.seen, learned + 3, 'a file ends when all its stories were practised');
  assert.match(await p.textContent('#filenote'), /All 3 practice questions of this file are done/);
  await p.selectOption('#kinset', 'own');

  /* The queue borrows the page for its own maps, and Relay is back as it was when the queue is done. */
  const mine = await now();
  await p.fill('#qplan', JSON.stringify(PLAN));
  await p.click('#qadd');
  await p.click('[data-word="nephew"]');
  await p.click('#qgo');
  await p.waitForFunction(() => window.__state().guest);
  assert.equal(await p.evaluate(() => document.body.classList.contains('relay')), false);
  await p.waitForFunction(
    () => window.__state().queue.every(j => j.state === 'done') && !window.__state().running,
    null,
    { timeout: 60000 }
  );
  await p.click('#step');
  await idle();
  s = await now();
  assert.deepEqual([s.setup, s.seen, s.steps, s.other], ['Relay', mine.seen, mine.steps, other]);
  assert.ok(s.view);
  assert.ok(await p.isVisible('#kinpuzzle'));

  /* With an LLM, here a stand-in: it gets three sentences at a time, and its words show while they come. */
  const { read } = await import('../parts.mjs');
  const R = new Function(`${read('src/engine.js')}${read('src/relay.js')}return RELAY;`)();
  const seed = await p.evaluate(() => window.__state().relay.map.seed);
  await p.evaluate(
    list => {
      window.__stories = list;
    },
    [...Array.from({ length: 600 }, (_, n) => R.practiceStory(seed, n)), ...R.testStories()]
  );
  await p.evaluate(reader);
  await p.selectOption('#model', 'Qwen3-4B');
  await p.evaluate(() => {
    document.getElementById('loadmodel').disabled = false;
  });
  await p.click('#loadmodel');
  await p.waitForFunction(() => !document.getElementById('step').disabled);
  await p.evaluate(() => {
    window.__pace = 40;
  });
  const was = (await now()).seen;
  await p.click('#keep');
  await p.waitForFunction(n => window.__state().relay.map.seen >= n + 4, was, { timeout: 60000 });
  await p.click('#keep');
  await idle();
  /* Stopped while a thought plays: that question was learned from, and the next run takes another. */
  await p.click('#keep');
  await p.waitForFunction(() => {
    const { view } = window.__state().relay;
    return view?.learned && !view.done && view.lines.length > 0;
  });
  assert.ok(await p.isDisabled('#kindoubt'), 'no switch changes during a run');
  await p.click('#keep');
  await idle();
  await p.click('#all');
  await p.waitForFunction(n => window.__state().relay.map.seen >= n + 7, was, { timeout: 60000 });
  await p.click('#all');
  await idle();
  const ids = (await now()).solved;
  assert.equal(new Set(ids).size, ids.length, 'no question is learned from twice');
  const asked = await p.evaluate(() => window.__asked);
  assert.ok(asked.length >= 4);
  assert.ok(asked.every(a => /^Qwen3-4B-q4f/.test(a.id) && !a.rule && a.text.length < 600));
  await p.selectOption('#kinpuzzle', { index: 60 });
  await p.click('#one');
  await p.waitForFunction(() => /^Reading: \w/.test(document.getElementById('kinread')?.textContent ?? ''));
  await idle();
  await shot('relay-llm');

  /* Back to the other setup, whose map waited. */
  await p.check('#setup-Solo');
  s = await now();
  assert.deepEqual([s.setup, s.other, s.seen], ['Solo', other, undefined]);
  assert.equal(await p.inputValue('#model'), 'none');
  assert.ok(await p.isVisible('#puzzle'));
  await p.click('#one');
  await idle();
  assert.equal((await now()).other, other + 1);
  await shot('solo-after');
  assert.deepEqual(bad, []);
  await browser.close();
  console.log(`PASS Relay: ${right}% right in practice, ${share}% on longer questions`);
})().catch(e => {
  console.error(e);
  process.exit(1);
});
