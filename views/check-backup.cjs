// Automatic backups of the queue, in a real browser: node views/check-backup.cjs dist/thought-map.html [folder for
// screenshots]
// The folder is a real one, in the browser's private storage, because no script can answer Chrome's own folder window.
const { everyday, standIn } = require('./browser.cjs');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const page = fs.readFileSync(process.argv[2]);
const shots = process.argv[3];
const PLAN = {
  plan: 'thought-map',
  replace: true,
  jobs: [
    {
      ask: 'Do fewer steps help?',
      model: 'Qwen3-0.6B',
      maps: 1,
      passes: 1,
      sides: [
        { name: '5 steps', set: { steps: 'few' } },
        { name: '9 steps', set: { steps: 'first' } }
      ]
    }
  ]
};
(async () => {
  const c = await everyday({ gpu: true }, { viewport: { width: 1366, height: 900 } });
  await c.route('http://127.0.0.1/**', r => r.fulfill({ contentType: 'text/html', body: page }));
  await c.addInitScript(() => {
    window.showDirectoryPicker = async () => {
      if (window.__cancel) throw new DOMException('no', 'AbortError');
      return (await navigator.storage.getDirectory()).getDirectoryHandle('maps', { create: true });
    };
  });
  const open = async () => {
    const p = await c.newPage();
    p.setDefaultTimeout(60000);
    p.bad = [];
    p.on('pageerror', e => p.bad.push(e.message));
    await p.goto('http://127.0.0.1/');
    await p.waitForFunction(
      () =>
        window.__state && document.querySelectorAll('#qlist li').length && !document.getElementById('backline').hidden
    );
    await p.evaluate(standIn);
    return p;
  };
  const line = p => p.textContent('#backsay');
  const files = p =>
    p.evaluate(async () => {
      const d = await (await navigator.storage.getDirectory()).getDirectoryHandle('maps', { create: true });
      const out = [];
      for await (const [name, f] of d) out.push([name, await (await f.getFile()).text()]);
      return out.sort((a, z) => (a[0] < z[0] ? -1 : 1));
    });
  const run = async p => {
    await p.fill('#qplan', JSON.stringify(PLAN));
    await p.click('#qadd');
    await p.waitForFunction(() =>
      window.__state().queue.some(j => j.state === 'waiting' && j.ask === 'Do fewer steps help?')
    );
    await p.click('#qgo');
    await p.waitForFunction(
      () =>
        window.__state().queue.every(j => j.state === 'done') &&
        !window.__state().running &&
        !/Pause/.test(document.getElementById('qgo').textContent),
      null,
      { timeout: 200000 }
    );
  };

  /* Nothing is written before a folder is picked, and closing Chrome's window changes nothing. */
  const p = await open();
  assert.equal(await line(p), 'No automatic backups yet.');
  await p.evaluate(() => {
    window.__cancel = true;
  });
  await p.click('#backpick');
  assert.equal(await line(p), 'No automatic backups yet.');
  await p.evaluate(() => {
    window.__cancel = false;
  });
  await p.click('#backpick');
  await p.waitForFunction(() =>
    /^Backups go to maps\. The newest 3 are kept\.$/.test(document.getElementById('backsay').textContent)
  );
  assert.equal((await files(p)).length, 0);

  /* The backup at the end holds the same as "Save everything". A file that is not the page's own stays. */
  await p.evaluate(async () => {
    const d = await (await navigator.storage.getDirectory()).getDirectoryHandle('maps');
    const w = await (await d.getFileHandle('a-mine.txt', { create: true })).createWritable();
    await w.write('mine');
    await w.close();
  });
  await run(p);
  await p.waitForFunction(() => /^Backed up just now to maps/.test(document.getElementById('backsay').textContent));
  const [d] = await Promise.all([p.waitForEvent('download'), p.click('#qsave')]);
  const rows = t =>
    t
      .trim()
      .split('\n')
      .map(l => JSON.parse(l))
      .map(r => (r.type === 'about' ? { ...r, saved: 0 } : r));
  const saved = rows(fs.readFileSync(await d.path(), 'utf8'));
  const made = (await files(p)).filter(f => f[0].startsWith('map-backup-'));
  assert.equal(made.length, 1);
  assert.deepEqual(rows(made[0][1]), saved);
  assert.ok(saved.filter(r => r.type === 'puzzle').length > 200);
  if (shots) await p.locator('#queue').screenshot({ path: `${shots}/backup.png` });

  /* After a reload it still knows the folder. Only the newest three of its own stay. */
  await p.close();
  const q = await open();
  assert.match(await line(q), /^Backed up .* to maps/);
  for (let i = 0; i < 3; i++) {
    await q.waitForTimeout(1100);
    await q.evaluate(() => new Promise(r => setTimeout(r, 0)));
    await run(q);
    await q.waitForFunction(() => /just now/.test(document.getElementById('backsay').textContent));
  }
  await q.waitForTimeout(500);
  const left = (await files(q)).map(f => f[0]);
  assert.equal(left.filter(n => n.startsWith('map-backup-')).length, 3, left.join());
  assert.ok(!left.includes(made[0][0]), 'the oldest is gone');
  assert.ok(left.includes('a-mine.txt'), 'what the page did not write stays');

  /* If Chrome takes the folder away, the queue goes on, the page says so, and a copy goes to Downloads. Allow brings
     the folder back. */
  await q.evaluate(() => {
    window.__create = FileSystemDirectoryHandle.prototype.getFileHandle;
    FileSystemDirectoryHandle.prototype.getFileHandle = async () => {
      throw new DOMException('no', 'NotAllowedError');
    };
  });
  const [copy] = await Promise.all([q.waitForEvent('download', { timeout: 200000 }), run(q)]);
  assert.match(copy.suggestedFilename(), /^map-backup-.*\.jsonl$/);
  await q.waitForFunction(() =>
    /^Chrome has closed the backup folder to this page\. Backups go to Downloads until you allow it again\.$/.test(
      document.getElementById('backsay').textContent
    )
  );
  if (shots) await q.locator('#queue').screenshot({ path: `${shots}/backup-lost.png` });
  await q.evaluate(() => {
    FileSystemDirectoryHandle.prototype.getFileHandle = window.__create;
  });
  await q.click('#backok');
  await q.waitForFunction(() => /^Backed up just now/.test(document.getElementById('backsay').textContent));
  assert.ok(await q.isHidden('#backok'));
  assert.deepEqual([p.bad, q.bad], [[], []]);
  console.log('PASS automatic backups: the same as a saved file, three at most, and a folder that is taken away');
  await c.close();
})().catch(e => {
  console.log('FAIL', e.message);
  process.exit(1);
});
