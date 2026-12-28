// The library behind the model must not fill up over a long queue: node views/check-memory.cjs dist/thought-map.html
// It asks for hundreds of different sentence rules in a real browser, the way the page's requests do, and watches the
// library's own memory.
const { launch } = require('./browser.cjs');
const assert = require('node:assert/strict');
const fs = require('node:fs');
(async () => {
  const b = await launch();
  const p = await b.newPage();
  const rules = JSON.parse(fs.readFileSync('src/speed-requests.json', 'utf8')).map(r => r.rule);
  p.setDefaultTimeout(60000);
  await p.route('http://page.test/**', r => r.fulfill({ contentType: 'text/html', body: '<p>' }));
  await p.goto('http://page.test/');
  /* Catches the memory of each part of the library as it starts. */
  await p.evaluate(() => {
    window.__memories = [];
    const start = WebAssembly.instantiate;
    WebAssembly.instantiate = async (...a) => {
      const r = await start.apply(WebAssembly, a);
      for (const x of Object.values((r.instance ?? r).exports))
        if (x instanceof WebAssembly.Memory) window.__memories.push(x);
      return r;
    };
  });
  await p.addScriptTag({
    type: 'module',
    content: fs.readFileSync('src/webllm.js', 'utf8') + '\nwindow.__pipeline = LLMChatPipeline.prototype;'
  });
  await p.waitForFunction(() => window.__pipeline);
  const sizes = await p.evaluate(async rules => {
    const letters = 'abcdefghijklmnopqrstuvwxyz';
    const words = [...letters, ...letters.toUpperCase(), ..." .,'?-"];
    const n = 20000;
    for (let i = 0; words.length < n; i++)
      words.push((i % 2 ? ' ' : '') + [i, i / 26, i / 676, i / 17576].map(x => letters[Math.floor(x) % 26]).join(''));
    const part = Object.assign(Object.create(window.__pipeline), {
      tokenizer: { getVocabSize: () => n, idToToken: i => words[i] },
      token_postproc_method: 'raw',
      prepend_space_in_encode: false,
      fullVocabSize: n,
      stopTokens: [n - 1]
    });
    const out = [];
    for (let i = 0; i < 600; i++) {
      const word = [i, i / 26, i / 676].map(x => letters[Math.floor(x) % 26]).join('');
      await part.prepareGrammarMatcherForSampling({
        response_format: { type: 'grammar', grammar: rules[i % rules.length].replace(/"([a-z]+) /, `"$1 ${word} `) }
      });
      if (i % 100 === 99) out.push(window.__memories.reduce((sum, m) => sum + m.buffer.byteLength, 0) / 1e6);
    }
    return out;
  }, rules);
  assert.equal(sizes.length, 6);
  assert.ok(sizes.at(-1) > 1, 'the memory was seen');
  assert.equal(sizes.at(-1), sizes[1], `the library's memory grew from ${sizes[1]} to ${sizes.at(-1)} MB`);
  console.log(`PASS 600 different sentence rules, and the library stays at ${sizes.at(-1).toFixed(0)} MB`);
  await b.close();
})().catch(e => {
  console.log('FAIL', e.message);
  process.exit(1);
});
