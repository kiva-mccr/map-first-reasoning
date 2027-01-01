// Watches a page while it runs and names every part that moves or changes size:
// node views/check-steady.cjs dist/thought-map.html [stored answers of a real model] [folder for screenshots]
const { launch, url } = require('./browser.cjs');
const fs = require('node:fs');
const [, , file, answers, shots] = process.argv;
const cache = new Map();
if (answers)
  for (const l of fs.readFileSync(answers, 'utf8').split('\n'))
    if (l)
      try {
        const [k, v] = JSON.parse(l);
        cache.set(k, v);
      } catch {
        /* half a line */
      }
const model = /id="loadmodel"/.test(fs.readFileSync(file, 'utf8'));
function fake() {
  if (window.llmFolder) window.llmFolder.ready = async () => {};
  window.makeEngine = async () => ({
    unload: async () => {},
    chat: {
      completions: {
        create: async q => {
          const text = await window.__known(
            JSON.stringify([q.messages, q.response_format?.grammar ?? '', q.max_tokens])
          );
          const rest = () => new Promise(r => setTimeout(r, window.__pace ?? 0));
          if (!q.stream) {
            await rest();
            return { choices: [{ message: { content: text } }] };
          }
          return (async function* () {
            for (const b of text.match(/\s*\S+/g)) {
              if (window.__pace) await rest();
              yield { choices: [{ delta: { content: b } }] };
            }
          })();
        }
      }
    }
  });
}
function watch() {
  const first = new Map();
  const moved = new Map();
  const name = e =>
    e.id
      ? '#' + e.id
      : e.getAttribute('aria-labelledby')
        ? 'section ' + e.getAttribute('aria-labelledby')
        : e.className
          ? '.' + String(e.className).split(' ')[0] + ' ' + e.textContent.slice(0, 14)
          : e.tagName + ' ' + e.textContent.slice(0, 14);
  const look = () => {
    if (!window.__hold)
      for (const e of [
        document.documentElement,
        ...document.querySelectorAll(
          'main>*,section,.head,.controls>*,.key,#web,#web3d,#mapnote,#verdict,#runtests,#testsum,#graph,.mini,.reel,.frame,.vwin,.vframe'
        )
      ]) {
        const r = e.getBoundingClientRect();
        // these may change inside a box that holds still
        if (!r.width || (e.id === 'verdict' && e.closest('.reel')) || (e.id === 'web' && e.closest('.frame'))) continue;
        const now =
          e === document.documentElement
            ? [0, e.scrollHeight]
            : [r.top + scrollY, r.height, r.left, r.width].map(Math.round);
        const was = first.get(e);
        if (!was) first.set(e, now);
        else {
          const d = Math.max(...now.map((x, i) => Math.abs(x - was[i])));
          if (d > 1) moved.set(name(e), Math.max(d, moved.get(name(e)) ?? 0));
        }
      }
    if (!window.__done) requestAnimationFrame(look);
  };
  look();
  window.__moved = () => [...moved].sort((a, b) => b[1] - a[1]);
}
(async () => {
  const b = await launch({ threeD: true, gpu: true });
  let ok = true;
  const one = async ([w, h], map, thread) => {
    const tag = `${w} ${map} ${thread}`;
    const c = await b.newContext({ viewport: { width: w, height: h } });
    const p = await c.newPage();
    const bad = [];
    p.setDefaultTimeout(30000);
    p.on('pageerror', e => bad.push(e.message));
    await p.exposeFunction('__known', k => {
      if (cache.has(k)) return cache.get(k);
      const g = JSON.parse(k)[1];
      const lines = Object.fromEntries(g.split('\n').map(l => l.split(' ::= ')));
      const pick = n => (/^".*"/.test(lines[n] ?? '') ? /"([^"]*)"/.exec(lines[n])[1] : 'some words');
      return [...lines.root.matchAll(/"([^"]*)"|(\w+)/g)].map(m => (m[2] ? pick(m[2]) : m[1])).join('');
    });
    await p.goto(url);
    await p.evaluate(() => document.fonts.ready);
    if (model) {
      await p.evaluate(fake);
      await p.selectOption('#model', process.env.TABLE ? 'none' : 'Qwen3-0.6B');
    }
    if (model && !process.env.TABLE) {
      await p.waitForFunction(() => !document.getElementById('loadmodel').disabled);
      await p.click('#loadmodel');
      await p.waitForFunction(() => !document.getElementById('step').disabled);
      await p.waitForTimeout(0);
    }
    await p.getByRole('button', { name: map, exact: true }).click();
    await p.locator('#twigs').setChecked(thread === 'Branches');
    await p.waitForTimeout(800);
    await p.evaluate(watch);
    /* every mode: a few steps, one puzzle, a long run at speed, then one slow enough to read */
    const idle = () => (model ? p.waitForFunction(() => !window.__state().running) : p.waitForTimeout(80));
    for (let i = 0; i < 4; i++) {
      await p.click('#step');
      await idle();
    }
    await p.click('#one');
    await idle();
    await p.click('#keep');
    await p.waitForTimeout(model ? 6000 : 4000);
    if (model) {
      await p.evaluate(() => {
        window.__pace = 25;
      });
      await p.waitForTimeout(7000);
    }
    /* the newest line is in view */
    const last = await p.evaluate(() => document.querySelector('.reel')?.scrollTop ?? null);
    await p.evaluate(() => {
      window.__hold = true;
    });
    if (shots)
      await p.screenshot({
        path: `${shots}/${tag.replaceAll(' ', '-')}.jpg`,
        type: 'jpeg',
        quality: 70,
        fullPage: w > 500
      });
    await p.waitForTimeout(150);
    await p.evaluate(() => {
      window.__hold = false;
    });
    await p.click('#keep');
    await idle();
    await p.waitForTimeout(300);
    const moved = await p.evaluate(() => {
      window.__done = true;
      return window.__moved();
    });
    const wide = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    const fine = !moved.length && !bad.length && wide <= 0 && (last === null || last < 60);
    ok &&= fine;
    console.log(
      fine ? 'PASS' : 'FAIL',
      tag,
      moved
        .slice(0, 12)
        .map(([n, d]) => `${n} ${d}`)
        .join(', '),
      bad[0] ?? '',
      wide > 0 ? 'too wide' : '',
      `from newest line ${last}`
    );
    await c.close();
  };
  const all = [
    [1366, 768],
    [390, 844]
  ].flatMap(s => ['2D', '3D'].flatMap(m => ['Plain', 'Branches'].map(t => [s, m, t])));
  if (process.env.TABLET) all.push([[768, 1024], '2D', 'Plain'], [[1000, 700], '3D', 'Branches']);
  for (let i = 0; i < all.length; i += 4) await Promise.all(all.slice(i, i + 4).map(a => one(...a)));
  await b.close();
  process.exit(ok ? 0 : 1);
})().catch(e => {
  console.log('STOPPED', e.message.slice(0, 400));
  process.exit(1);
});
