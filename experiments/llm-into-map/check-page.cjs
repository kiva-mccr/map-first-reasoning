// The page in a browser with two stand-ins for the LLMs: node check-page.cjs <page.html> [picture.png]
// The stand-ins know the answers, so the scores mean nothing. It checks that the page runs to the end, stops, goes on and saves.
const { chromium } = require('playwright');
const http = require('node:http');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const path = require('node:path');
const rooms = JSON.parse(fs.readFileSync(process.argv[2], 'utf8').match(/^const ROOMS = (.*);$/m)[1]);
const calls = { big: 0, tiny: 0 };
const KINDS = 'note what opens what | place | writes down which thing opens which\nnote a place | place | writes down where something is\ngo one step back | solve | asks what the last needed thing needs in turn\ncheck the old | check | sees whether a fact still holds';
function think(ms) {
  const sys = ms[0].content, text = ms.findLast(m => m.role === 'user' && !m.content.endsWith('in the same form.')).content;
  if (sys.startsWith('You sort thoughts. Someone')) return KINDS;
  if (sys.startsWith('You sort thoughts into')) return text.split('\n').map((_, i) => `${i + 1}: ${/opens|open/.test(_) ? 1 : 2}`).join('\n');
  if (sys.startsWith('A learner')) return 'step: 1\nkind: 2\nthought: Start here.\nnew: none\nold: none';
  if (sys.startsWith('Answer')) return `answer: ${rooms.find(r => text.startsWith(r.told)).answer}`;
  const sentence = text.match(/^Sentence: (.*)$/m)[1];
  const facts = [...text.matchAll(/^\d+\. (.+)$/gm)].map(m => m[1]);
  const room = rooms.find(r => facts.length && facts.every(f => r.told.includes(f)) && text.includes(r.ask));
  const sayAnswer = sentence.startsWith('(The') ? `\nanswer: ${room?.answer ?? 'none'}` : '';
  return `stage: place\nmove: note it\nfrom: none\nthought: ${sentence}\nnew: ${sayAnswer ? 'none' : sentence}\nold: none\nthen: ${sayAnswer ? 'answer' : 'read on'}${sayAnswer}`;
}
const serve = (port, id, who) => http.createServer((q, a) => {
  const head = { 'access-control-allow-origin': 'null', 'access-control-allow-headers': 'content-type', 'content-type': 'application/json' };
  if (q.method === 'OPTIONS') return a.writeHead(204, head).end();
  if (q.url === '/v1/models') return a.writeHead(200, head).end(JSON.stringify({ data: [{ id }] }));
  let body = '';
  q.on('data', d => (body += d)).on('end', () => {
    calls[who]++;
    a.writeHead(200, head).end(JSON.stringify({ choices: [{ message: { content: think(JSON.parse(body).messages) } }], usage: { completion_tokens: 5 } }));
  });
}).listen(port);
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1200, height: 1100 }, acceptDownloads: true });
  const errors = [];
  p.on('pageerror', e => (errors.push(String(e)), console.error(String(e))));
  await p.goto('file://' + path.resolve(process.argv[2]));
  await p.click('#go');
  await p.waitForFunction(() => document.getElementById('msg').textContent.includes('does not answer'));
  const servers = [serve(8490, 'Qwen3-1.7B', 'tiny'), serve(8491, 'Qwen3.6-35B', 'big')];
  await p.click('#go');
  await p.waitForFunction(() => /[4-9]\d of/.test(document.getElementById('steps').textContent));
  await p.click('#stop');
  await p.waitForFunction(() => !document.getElementById('go').disabled);
  const had = calls.big;
  await p.reload();
  assert.equal(await p.textContent('#go'), 'Go on');
  await p.click('#go');
  await p.waitForFunction(() => document.getElementById('msg').textContent.startsWith('Done') || document.getElementById('msg').textContent.length > 120, null, { timeout: 90000 });
  assert.match(await p.textContent('#msg'), /^Done/);
  await p.click('[data-move="note what opens what"]');
  const [d] = await Promise.all([p.waitForEvent('download'), p.click('#save')]);
  const saved = JSON.parse(fs.readFileSync(await d.path()));
  // The page of all-together is checked by this file too. Its map has another name in the results.
  assert.equal(Object.keys(saved.results.corrected ?? saved.results.all).length, rooms.filter(r => r.held).length);
  assert.ok(Object.keys(saved.kept).length > 400 && saved.mind.moves.length === 4);
  if (process.env.SIZE) console.log('saved file', Math.round(JSON.stringify(saved).length / 1e6), 'MB');
  if (process.argv[3]) await p.screenshot({ path: process.argv[3], fullPage: true });
  await p.setViewportSize({ width: 390, height: 800 });
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'fits a phone');
  assert.deepEqual(errors, []);
  console.log('ok', calls, 'before the stop', had);
  await b.close();
  servers.forEach(s => s.close());
})().catch(e => { console.error(e); process.exit(1); });
