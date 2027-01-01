// Remembering the finished examples must save reading and nothing else. A stand-in for the library writes down how each
// request was read. node test/keep.mjs
import assert from 'node:assert/strict';
import { read } from '../parts.mjs';

const keepExamples = new Function(read('src/keep-examples.js') + '\nreturn keepExamples;')();
/* A sequence is the list of parts it was read in, so two requests can only look the same if they were read the same
   way. */
function library(contextWindowSize = 4096) {
  const memory = new Map([[0, []]]);
  const size = parts => parts.flat().length;
  const upTo = (parts, end) => {
    const out = [];
    for (const p of parts) {
      if (end <= 0) break;
      out.push(p.slice(0, end));
      end -= p.length;
    }
    return out;
  };
  const p = {
    contextWindowSize,
    prefillChunkSize: 1024,
    config: {},
    filledKVCacheLength: 0,
    tokensRead: 0,
    memory,
    tvm: {
      scalar: v => v,
      beginScope() {},
      endScope() {},
      detachFromCurrentScope: f => f,
      getGlobalFunc: name => {
        assert.equal(name, 'vm.builtin.kv_state_fork_sequence');
        return (_, from, to, end) => {
          assert.ok(memory.has(from) && !memory.has(to), 'a copy goes from a known sequence to a new one');
          assert.ok(end <= size(memory.get(from)));
          memory.set(to, upTo(memory.get(from), end));
        };
      }
    },
    getActiveKVStates: () => ['kv'],
    tokenizer: { encode: s => s.split(' ') },
    fKVCacheRemoveSequence: (_, id) => assert.ok(memory.delete(id), 'only what is there is removed'),
    fKVCacheAddSequence: (_, id) => {
      assert.ok(!memory.has(id));
      memory.set(id, []);
    },
    resetKVCache() {
      memory.clear();
      memory.set(0, []);
    },
    async getInputData() {
      const all = p.conversation.getPromptArray().flatMap(s => s.split(' '));
      return [[all], all.length, null];
    },
    async embedAndForward([tokens], n) {
      assert.equal(tokens.length, n);
      assert.ok(n <= p.prefillChunkSize);
      memory.get(0).push(tokens);
      p.filledKVCacheLength += n;
      p.tokensRead += n;
    }
  };
  p.ask = async (examples, question) => {
    p.resetKVCache();
    p.filledKVCacheLength = 0;
    p.conversation = { getPromptArray: () => [...examples, question, 'answer:'] };
    const [data] = await p.getInputData();
    await p.embedAndForward(data, data[0].length);
    await p.embedAndForward([['word']], 1);
    assert.equal(p.filledKVCacheLength, size(memory.get(0)));
    return JSON.stringify(memory.get(0));
  };
  return p;
}
const step = (name, words = 5) => ['system words', ...Array.from({ length: words }, (_, i) => `${name} example ${i}`)];
const requests = [
  ['event', 'the dog'],
  ['goal', 'the cat'],
  ['event', 'the fox'],
  ['goal', 'the cat'],
  ['event', 'the dog'],
  ['answer', 'a hen'],
  ['goal', 'a hen']
].map(([s, q]) => [step(s), q]);

const plain = library();
const keeping = library();
const forgetful = library();
const first = [];
const memory = keepExamples(forgetful);
keepExamples(keeping);
for (const [examples, question] of requests) {
  const kept = await keeping.ask(examples, question);
  memory.forget();
  const fresh = await forgetful.ask(examples, question);
  const whole = await plain.ask(examples, question);
  assert.equal(kept, fresh, 'the same request is read the same way whether or not its examples were remembered');
  assert.deepEqual(JSON.parse(kept).flat(), JSON.parse(whole).flat(), 'and nothing is left out or read twice');
  first.push(kept);
}
assert.equal(first[0], first[4], 'the first time a step is asked is no different from later times');
assert.ok(keeping.tokensRead < forgetful.tokensRead * 0.7);
assert.equal(forgetful.tokensRead, plain.tokensRead);

/* With little room the oldest make way, and answers still do not change. */
const small = library(120);
keepExamples(small);
const roomy = library();
keepExamples(roomy);
for (let i = 0; i < 40; i++) {
  const r = [step('step' + ((i * 7) % 5), 6), 'question ' + i];
  assert.equal(await small.ask(...r), await roomy.ask(...r));
  assert.ok(small.memory.size <= 4, 'the memory does not fill up');
}
/* Switched off, each request is read whole, as the library does by itself. Switched on again, nothing from before is
   left. */
const both = library();
const dial = keepExamples(both);
for (const on of [true, false, false, true]) {
  dial.on = on;
  for (const [examples, question] of requests)
    assert.equal(await both.ask(examples, question), await (on ? keeping : plain).ask(examples, question));
  assert.equal(both.memory.size > 1, on);
}
/* A large model reads long requests in pieces, which changes how they are read but loses nothing. */
const pieces = library();
keepExamples(pieces);
pieces.prefillChunkSize = 7;
const ask = pieces.embedAndForward;
pieces.embedAndForward = async ([tokens], n) => {
  for (let at = 0; at < n; at += 7) await ask([tokens.slice(at, at + 7)], Math.min(7, n - at));
};
for (const [examples, question] of requests)
  assert.deepEqual(
    JSON.parse(await pieces.ask(examples, question)).flat(),
    JSON.parse(await plain.ask(examples, question)).flat()
  );
/* Without examples, or with examples too long to read at once, a request is left as it was. */
const odd = library();
keepExamples(odd);
assert.equal(await odd.ask([], 'only a question'), await plain.ask([], 'only a question'));
console.log('PASS remembering the examples: the same reading every time, and less of it');
