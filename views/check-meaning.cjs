/* Reading a story by meaning, in a real browser: the switch, the note under a line, what is remembered, and what is
   saved. node views/check-meaning.cjs dist/thought-map.html [folder for screenshots] [folder that holds the real
   checker and its runtime] Without the last one, a stand-in says every first option means the same. */
const assert = require('node:assert/strict');
const fs = require('fs');
const { launch, url } = require('./browser.cjs');
function fake() {
  window.__judged = 0;
  if (window.llmFolder) window.llmFolder.ready = async () => {};
  window.makeEngine = async () => ({
    unload: async () => {},
    chat: {
      completions: {
        create: async () =>
          (async function* () {
            yield { choices: [{ delta: { content: 'nothing useful' } }] };
          })()
      }
    }
  });
}
const standIn = () => {
  window.checkerLib = async () => {
    if (window.__broken) throw new Error('no connection');
    return {
      makeChecker: async () => async (line, options) => {
        window.__judged++;
        return options.map((_, i) => (i ? 0 : 1));
      }
    };
  };
};
(async () => {
  const [, , , shots, real] = process.argv;
  const b = await launch({ gpu: true });
  const p = await b.newPage({ viewport: { width: 1366, height: 900 }, deviceScaleFactor: 2 });
  const bad = [];
  p.setDefaultTimeout(90000);
  p.on('pageerror', e => bad.push(e.message));
  if (real) {
    // this machine hands over the files the page would download
    const roots = { 'cdn.jsdelivr.net': real + '/node_modules/onnxruntime-web', 'huggingface.co': real + '/models' };
    const server = require('http').createServer((q, r) => {
      const f = decodeURIComponent(q.url).slice(1);
      r.setHeader('access-control-allow-origin', '*');
      if (!fs.existsSync(f)) {
        r.statusCode = 404;
        return r.end();
      }
      r.setHeader(
        'content-type',
        /js$/.test(f)
          ? 'text/javascript'
          : /wasm$/.test(f)
            ? 'application/wasm'
            : /json$/.test(f)
              ? 'application/json'
              : 'application/octet-stream'
      );
      r.setHeader('content-length', fs.statSync(f).size);
      fs.createReadStream(f).pipe(r);
    });
    server.unref();
    await new Promise(ok => server.listen(0, ok));
    for (const host in roots)
      await p.route(`https://${host}/**`, r =>
        r.fulfill({
          status: 302,
          headers: {
            'access-control-allow-origin': '*',
            location:
              `http://localhost:${server.address().port}/` +
              encodeURI(
                roots[host] +
                  new URL(r.request().url()).pathname
                    .replace(/^\/npm\/onnxruntime-web@[^/]+/, '')
                    .replace('/resolve/main', '')
              )
          }
        })
      );
  }
  const start = async () => {
    await p.waitForFunction(() => window.__state?.().map);
    await p.evaluate(fake);
    if (!real) await p.evaluate(standIn);
  };
  const state = () =>
    p.evaluate(() => {
      const s = window.__state();
      return {
        settings: s.settings,
        story: s.th.puzzle.story.map(l => l[0]),
        said: s.th.puzzle.said,
        seen: s.map.puzzlesSeen,
        judged: window.__judged,
        last: s.map.settings.at(-1)
      };
    });
  const idle = () => p.waitForFunction(() => !window.__state().running);
  const load = async () => {
    await p.click('#loadmodel');
    await p.waitForFunction(() => window.__state().ready);
  };
  await p.goto(url);
  await start();
  await p.click('#switches summary');
  assert.ok(await p.isDisabled('#story'), 'Solo does not read');
  assert.ok(await p.evaluate(() => document.querySelector('#set option[value=worded]').disabled));
  await p.click('input[value="Lifeline"]');
  await load();
  assert.equal((await state()).settings.story, 'exact', 'off to start');

  /* Off: the story stays as written. On: lines are read, and the page shows both. */
  await p.selectOption('#set', 'worded');
  await p.selectOption('#puzzle', 'carry-1-w');
  await p.click('#one');
  await idle();
  let s = await state();
  assert.equal(s.said, undefined);
  assert.equal(await p.locator('.readas').count(), 0);
  await p.selectOption('#story', 'meaning');
  await p.selectOption('#puzzle', 'carry-1-w');
  const written = (await state()).story;
  await p.evaluate(() => {
    const at = () =>
      ['web', 'hthread', 'runtests']
        .map(id => Math.round(document.getElementById(id).getBoundingClientRect().top + scrollY))
        .join();
    window.__at = new Set([at()]);
    const look = () => {
      window.__at.add(at());
      requestAnimationFrame(look);
    };
    look();
  });
  await p.click('#one');
  await idle();
  s = await state();
  assert.equal(await p.evaluate(() => window.__at.size), 1, 'nothing jumps');
  assert.ok(Object.keys(s.said).length > 0);
  assert.equal(s.last.story, 'meaning');
  assert.equal(await p.locator('.readas').count(), Object.keys(s.said).length);
  for (const [i, said] of Object.entries(s.said)) assert.equal(said, written[i]);
  if (shots) await p.locator('#thread').screenshot({ path: `${shots}/meaning.png` });
  if (real) {
    console.log(written, s.story);
    await b.close();
    return;
  }

  /* Every wording is judged once, also after a reload. */
  const judged = s.judged;
  assert.ok(judged > 0);
  await p.selectOption('#puzzle', 'carry-1-w');
  await p.click('#one');
  await idle();
  assert.equal((await state()).judged, judged);
  await p.reload();
  await start();
  assert.equal((await state()).settings.story, 'meaning');
  await load();
  await p.click('#switches summary');
  await p.selectOption('#puzzle', 'carry-1-w');
  await p.click('#one');
  await idle();
  s = await state();
  assert.equal(s.judged, 0);
  assert.ok(Object.keys(s.said).length);

  /* A checker that does not load is said, the run goes on word for word, and saved data says that too. */
  await p.reload();
  await start();
  await p.evaluate(() => {
    window.__broken = true;
  });
  await load();
  await p.click('#switches summary');
  await p.selectOption('#puzzle', 'gifts-1-w');
  const seen = (await state()).seen;
  await p.click('#one');
  await idle();
  s = await state();
  assert.match(await p.textContent('#trouble'), /word for word. no connection/);
  assert.equal(s.seen, seen + 1);
  assert.equal(s.said, undefined);
  assert.equal(s.last.story, 'exact');
  assert.deepEqual(bad, []);
  await b.close();
  console.log('PASS reading by meaning');
})().catch(e => {
  console.error(e);
  process.exit(1);
});
