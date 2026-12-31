// The folder that keeps the LLMs, in a real browser: node views/check-folder.cjs dist/thought-map.html [folder for
// screenshots]
// The folder is a real one, in the browser's private storage, because no script can answer Chrome's own folder window.
// Hugging Face is a stand-in that hands out small files, so no LLM starts here.
const { everyday, standIn } = require('./browser.cjs');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const page = fs.readFileSync(process.argv[2]);
const shots = process.argv[3];
const LLM = 'https://huggingface.co/mlc-ai/Qwen3-0.6B-q4f32_1-MLC/resolve/main/';
const CHECKER = 'https://huggingface.co/MoritzLaurer/deberta-v3-xsmall-zeroshot-v1.1-all-33/resolve/main/';
(async () => {
  const c = await everyday({ gpu: true }, { viewport: { width: 1366, height: 900 }, deviceScaleFactor: 2 });
  const asked = [];
  await c.route('**/*', r => {
    const url = r.request().url();
    if (url.startsWith('http://127.0.0.1')) return r.fulfill({ contentType: 'text/html', body: page });
    if (!/^https?:/.test(url)) return r.continue();
    asked.push(url);
    // the settings arrive, and what comes after them does not, so loading stops there
    return /config\.json$/.test(url)
      ? r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"a":1}' })
      : r.fulfill({ status: 404, headers: { 'access-control-allow-origin': '*' }, body: '' });
  });
  await c.addInitScript(() => {
    window.__picks = 0;
    window.showDirectoryPicker = async () => {
      window.__picks++;
      if (window.__cancel) throw new DOMException('no', 'AbortError');
      return (await navigator.storage.getDirectory()).getDirectoryHandle(window.__name ?? 'LLMs', { create: true });
    };
    Object.defineProperty(navigator, 'gpu', { value: { requestAdapter: async () => ({ features: new Set() }) } });
  });
  const open = async () => {
    const p = await c.newPage();
    p.setDefaultTimeout(15000);
    p.bad = [];
    p.on('pageerror', e => p.bad.push(e.message));
    await p.goto('http://127.0.0.1/');
    await p.waitForFunction(() => window.__state && document.querySelectorAll('#qlist li').length);
    return p;
  };
  const choose = async p => {
    await p.selectOption('#model', 'Qwen3-0.6B');
    await p.waitForFunction(() => !document.getElementById('loadmodel').disabled);
  };
  const says = (p, id, text) =>
    p.waitForFunction(([id, text]) => document.getElementById(id).textContent.includes(text), [id, text]);
  const files = (p, name = 'LLMs') =>
    p.evaluate(async name => {
      const out = {};
      const walk = async (d, at) => {
        for await (const [n, h] of d)
          if (h.kind === 'file') out[at + n] = await (await h.getFile()).text();
          else await walk(h, `${at}${n}/`);
      };
      await walk(await (await navigator.storage.getDirectory()).getDirectoryHandle(name, { create: true }), '');
      return out;
    }, name);
  const store = (p, what, url, body) =>
    p.evaluate(
      async ([what, url, body]) => {
        const s = await window.llmFolder.caches.open('webllm/model');
        const got = await s[what](new Request(url), ...(body !== undefined ? [new Response(body)] : []));
        return got?.text();
      },
      [what, url, body]
    );

  /* No line without an LLM. Closing Chrome's window loads nothing and says what to do. */
  const p = await open();
  assert.ok(await p.isHidden('#llmline'));
  await choose(p);
  await says(p, 'llmsay', 'The LLMs go in a folder you choose');
  if (shots) await p.locator('section[aria-labelledby=hmodel]').screenshot({ path: `${shots}/folder-none.png` });
  await p.evaluate(() => {
    window.__cancel = true;
  });
  await p.click('#loadmodel');
  await says(p, 'trouble', 'Choose a folder for the LLMs first');
  assert.deepEqual(asked, []);

  /* What the browser held before is moved, not downloaded again. The LLM library itself reads and writes the folder. */
  await p.evaluate(async url => {
    window.__cancel = false;
    await (await caches.open('webllm/model')).put(url, new Response('from before'));
  }, `${LLM}params_shard_0.bin`);
  await p.click('#loadmodel');
  await says(p, 'llmsay', 'The LLMs are kept in your folder “LLMs”.');
  await says(p, 'trouble', 'The model did not load.');
  const at = 'mlc-ai/Qwen3-0.6B-q4f32_1-MLC/';
  assert.equal((await files(p))[`${at}mlc-chat-config.json`], '{"a":1}', 'WebLLM wrote its settings to the folder');
  assert.equal(await store(p, 'match', `${LLM}params_shard_0.bin`), 'from before');
  assert.equal((await files(p))[`${at}params_shard_0.bin`], 'from before');
  assert.equal(await p.evaluate(async url => !!(await caches.match(url)), `${LLM}params_shard_0.bin`), false);
  if (shots) await p.locator('section[aria-labelledby=hmodel]').screenshot({ path: `${shots}/folder.png` });

  /* Files from elsewhere stay in the browser. An empty file counts as missing. */
  await store(p, 'put', 'https://example.com/helper.wasm', 'helper');
  assert.equal(await store(p, 'match', 'https://example.com/helper.wasm'), 'helper');
  await store(p, 'put', `${LLM}half.bin`, '');
  assert.equal(await store(p, 'match', `${LLM}half.bin`), undefined);
  assert.ok(!Object.keys(await files(p)).some(f => /helper/.test(f)));

  /* The checker goes to the folder too. */
  await p.evaluate(async () => {
    const text = document.getElementById('checkerlib').textContent;
    const lib = await import(URL.createObjectURL(new Blob([text], { type: 'text/javascript' })));
    await lib.makeChecker().catch(() => {});
  });
  assert.ok(asked.some(u => u.startsWith(CHECKER)));
  assert.equal((await files(p))['MoritzLaurer/deberta-v3-xsmall-zeroshot-v1.1-all-33/config.json'], '{"a":1}');
  await p.close();

  /* Another page knows the folder, and downloads nothing that is there. */
  const q = await open();
  await choose(q);
  await says(q, 'llmsay', 'The LLMs are kept in your folder “LLMs”.');
  const before = asked.length;
  await q.click('#loadmodel');
  await says(q, 'trouble', 'The model did not load.');
  assert.equal(await q.evaluate(() => window.__picks), 0);
  assert.ok(!asked.slice(before).some(u => u.endsWith('mlc-chat-config.json')));

  /* A folder the browser has closed: said in plain words. A folder that is gone: it asks for a new one. */
  await q.evaluate(() => {
    FileSystemDirectoryHandle.prototype.requestPermission = async () => {
      throw new DOMException('no', 'SecurityError');
    };
  });
  await q.click('#loadmodel');
  await says(q, 'trouble', 'Chrome has closed the folder with the LLMs to this page.');
  await q.evaluate(async () => {
    FileSystemDirectoryHandle.prototype.requestPermission = async () => 'granted';
    await (await navigator.storage.getDirectory()).removeEntry('LLMs', { recursive: true });
    window.__name = 'Other';
  });
  await q.click('#loadmodel');
  await says(q, 'llmsay', 'The LLMs are kept in your folder “Other”.');
  await says(q, 'trouble', 'The model did not load.');
  assert.equal((await files(q, 'Other'))[`${at}mlc-chat-config.json`], '{"a":1}');

  /* The queue asks before it starts, and does not start without a folder. */
  await q.close();
  const r = await open();
  await r.evaluate(standIn);
  await r.evaluate(() => {
    window.llmFolder.ready = async () => {
      throw new DOMException('no', 'AbortError');
    };
  });
  await r.fill(
    '#qplan',
    JSON.stringify({
      plan: 'thought-map',
      replace: true,
      jobs: [
        {
          ask: 'Fewer?',
          model: 'Qwen3-0.6B',
          maps: 1,
          passes: 1,
          sides: [
            { name: 'a', set: { steps: 'few' } },
            { name: 'b', set: { steps: 'first' } }
          ]
        }
      ]
    })
  );
  await r.click('#qadd');
  await r.waitForFunction(() => window.__state().queue.some(j => j.ask === 'Fewer?'));
  await r.click('#qgo');
  await says(r, 'qnote', 'Choose a folder for the LLMs first');
  assert.ok(!(await r.evaluate(() => window.__state().running)));
  await r.evaluate(() => {
    window.llmFolder.ready = async () => {};
  });
  await r.click('#qgo');
  await r.waitForFunction(() => window.__asked > 5);
  assert.ok(!/Choose a folder/.test(await r.textContent('#qnote')));
  await r.click('#qgo');
  assert.deepEqual([p.bad, q.bad, r.bad], [[], [], []]);
  console.log('PASS the folder for the LLMs: picked, shared, moved into, closed, gone, and asked for by the queue');
  await c.close();
})().catch(e => {
  console.log('FAIL', e.message);
  process.exit(1);
});
