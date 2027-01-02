// The LLM in a program outside the browser: whole replies come through as they are written, half ones never count, and
// several run at once without changing their order. A small server stands in for the program. node test/outside.mjs
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { read } from '../parts.mjs';

const kept = new Map();
const { outsideLLM, asModel } = new Function(
  'kept',
  `${read('src/model.js')}${read('src/outside.js')}
  store.get = async (_, k) => kept.get(k);
  store.put = async (_, v, k) => void kept.set(k, v);
  return { outsideLLM, asModel };`
)(kept);
const R = new Function(read('src/engine.js') + read('src/relay.js') + '\nreturn RELAY;')();

/* What the stand-in does next. */
let mode = 'good';
const got = [];
const server = createServer(async (q, a) => {
  if (q.url === '/health') return a.writeHead(mode === 'loading' ? 503 : 200).end('{}');
  if (q.url === '/v1/models') return a.end(JSON.stringify({ data: [{ id: mode === 'other' ? 'Gemma' : 'Qwen3-4B' }] }));
  let body = '';
  for await (const b of q) body += b;
  got.push(JSON.parse(body));
  if (mode === 'error') return a.writeHead(500).end('{}');
  const line = x => `data: ${JSON.stringify(x)}\n\n`;
  const all = Buffer.from(
    line({ choices: [{ delta: { role: 'assistant', content: null } }] }) +
      line({ choices: [{ delta: { content: 'Ana’s ' } }] }) +
      line({ choices: [{ delta: { content: 'aunt' } }] })
  );
  // cut in the middle of a line and of a letter
  const cut = all.indexOf('’') + 1;
  a.write(all.subarray(0, cut));
  await new Promise(r => setTimeout(r, 30));
  a.write(all.subarray(cut));
  if (mode === 'cut') return a.end();
  if (mode === 'drop') return setTimeout(() => a.destroy(), 20);
  if (mode === 'inside') return a.end(line({ error: { message: 'out of room' } }));
  a.end('data: [DONE]\n\n');
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const at = `http://127.0.0.1:${server.address().port}`;

mode = 'loading';
await assert.rejects(outsideLLM('Qwen3-4B', at), /still getting ready/);
mode = 'other';
await assert.rejects(outsideLLM('Qwen3-4B', at), /another LLM, Gemma/);
await assert.rejects(outsideLLM('Qwen3-4B', 'http://127.0.0.1:1'), /does not answer/);

mode = 'good';
const llm = await outsideLLM('Qwen3-4B', at);
const ask = asModel(llm, 'Qwen3-4B');
const say = text => [{ role: 'user', content: text }];
const heard = [];
assert.equal(await ask(say('one'), undefined, 400, w => heard.push(w)), 'Ana’s aunt');
assert.ok(heard.length >= 2 && heard.at(-1) === 'Ana’s aunt', 'the words show as they come');
assert.deepEqual(
  [got[0].temperature, got[0].max_tokens, got[0].stream, got[0].chat_template_kwargs.enable_thinking],
  [0, 400, true, false]
);
assert.equal(kept.size, 1);
assert.match([...kept.keys()][0], /outside/, 'its replies are kept apart from those written in the browser');
await ask(say('one'), undefined, 400, () => {});
assert.equal(got.length, 1, 'the same question is not asked twice');

for (const bad of ['error', 'cut', 'drop', 'inside']) {
  mode = bad;
  await assert.rejects(
    ask(say(bad), undefined, 400, () => {}),
    Error,
    bad
  );
}
assert.equal(kept.size, 1, 'half a reply is never kept');

/* The queue sends sentence rules, and sometimes wants the whole reply at once. */
mode = 'good';
assert.equal(await ask(say('rule'), 'root ::= "Ana"', 80, () => {}), 'Ana’s aunt');
assert.equal(got.at(-1).grammar, 'root ::= "Ana"');
assert.equal(await ask(say('whole'), undefined, 80, null), 'Ana’s aunt');
assert.ok(!('grammar' in got.at(-1)));

/* Time in which several replies were written counts once. */
mode = 'good';
const before = ask.seconds;
const t = performance.now();
await Promise.all([1, 2, 3, 4].map(n => ask(say(`at once ${n}`), undefined, 400, () => {})));
assert.ok(ask.seconds - before <= (performance.now() - t) / 1000 + 0.001);
server.close();

/* Lanes: in order, never more than so many, and after a failure nothing new starts. */
const wait = ms => new Promise(r => setTimeout(r, ms));
let now = 0;
let most = 0;
const began = [];
const lane = R.newLanes(3);
await Promise.all(
  Array.from({ length: 10 }, (_, i) =>
    lane(async () => {
      began.push(i);
      most = Math.max(most, ++now);
      await wait(10 - i);
      now--;
    })
  )
);
assert.deepEqual([began, most], [[0, 1, 2, 3, 4, 5, 6, 7, 8, 9], 3]);
const broken = R.newLanes(2);
let ran = 0;
const ends = await Promise.allSettled(
  Array.from({ length: 6 }, (_, i) =>
    broken(async () => {
      ran++;
      await wait(5);
      if (i === 1) throw new Error('gone');
      await wait(20);
    })
  )
);
assert.equal(ran, 2);
assert.deepEqual(
  ends.map(e => e.reason?.message),
  [undefined, 'gone', 'gone', 'gone', 'gone', 'gone']
);

/* Reading ahead: each story once, in order, and only the next few. */
const read4 = [];
const next = R.readAhead(
  3,
  i => (i < 5 ? i + 1 : null),
  async p => (read4.push(p), p * 10)
);
assert.equal(await next(0), 10);
assert.deepEqual(read4, [1, 2, 3]);
for (let i = 1; i < 5; i++) assert.equal(await next(i), (i + 1) * 10);
assert.deepEqual(read4, [1, 2, 3, 4, 5]);
console.log('An LLM outside the browser: whole replies only, four at once, in order.');
