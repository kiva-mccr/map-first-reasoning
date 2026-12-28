/* ===== The model as a swappable part, and the store that remembers what it wrote =====
   The model is frozen and always takes its likeliest word, so the same request gives the same sentence.
   Each request is therefore asked once per model and remembered in this browser. */
const MODELS = [
  ['Qwen3-0.6B', 'Qwen3 0.6B, about 340 MB'],
  ['Qwen3-1.7B', 'Qwen3 1.7B, about 980 MB'],
  ['Llama-3.2-1B-Instruct', 'Llama 3.2 1B, about 700 MB'],
  ['Qwen3.5-2B', 'Qwen3.5 2B, about 1,060 MB, slower']
];
/* Each model comes in two forms. f16 is smaller and faster, but needs a graphics card that can count with half the
   usual digits. Older cards, such as NVIDIA's GTX 10 series, get f32. The two can word an answer differently, so what
   one wrote is never used for the other. NEEDS is the memory each form takes on the card, in GB, as the library lists
   it. */
const NEEDS = {
  'Qwen3-0.6B': { f16: 1.4, f32: 1.9 },
  'Qwen3-1.7B': { f16: 2, f32: 2.6 },
  'Llama-3.2-1B-Instruct': { f16: 0.9, f32: 1.1 },
  'Qwen3.5-2B': { f16: 2.2, f32: 2.6 }
};
const makeStore = (name, make) => {
  const store = {
    db: null,
    open() {
      return new Promise((ok, no) => {
        const q = indexedDB.open(name, 1);
        q.onupgradeneeded = () => make(q.result);
        q.onsuccess = () => {
          store.db = q.result;
          ok();
        };
        q.onerror = () => no(q.error);
      });
    },
    run(name, mode, work) {
      return new Promise((ok, no) => {
        if (!store.db) {
          ok(undefined);
          return;
        }
        const t = store.db.transaction(name, mode, { durability: 'relaxed' });
        const q = work(t.objectStore(name));
        t.oncomplete = () => ok(q?.result);
        t.onerror = t.onabort = () => no(t.error);
      });
    },
    get: (name, key) => store.run(name, 'readonly', s => s.get(key)),
    put: (name, value, key) =>
      store.run(name, 'readwrite', s => (key === undefined ? s.add(value) : s.put(value, key))),
    all: name => store.run(name, 'readonly', s => s.getAll()),
    count: name => store.run(name, 'readonly', s => s.count())
  };
  return store;
};
const store = makeStore('thought-map-shared', db => {
  db.createObjectStore('fills');
  db.createObjectStore('log', { autoIncrement: true });
  db.createObjectStore('state');
});
function fingerprint(text) {
  // 106 bits, plenty to tell requests apart
  const part = seed => {
    let a = 0xdeadbeef ^ seed;
    let b = 0x41c6ce57 ^ seed;
    for (let i = 0; i < text.length; i++) {
      const c = text.charCodeAt(i);
      a = Math.imul(a ^ c, 2654435761);
      b = Math.imul(b ^ c, 1597334677);
    }
    a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
    b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
    return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
  };
  return part(1) + part(2);
}
class Stopped extends Error {}
/* Wraps a loaded engine as model(messages, grammar, max) -> text. alive() is asked before every request, so a run can
   be stopped. hear(text so far) is called as the words come. remember() says whether finished examples are read once
   and remembered. */
function asModel(engine, id, alive = () => true, hear = null, remember = () => false) {
  const model = async (messages, rule, max = 80) => {
    if (!alive()) throw new Stopped();
    const once = remember();
    if (engine.keeps) engine.keeps.on = once;
    const key =
      id +
      (engine.form === 'f32' ? '|f32' : '') +
      (once ? '|two parts|' : '|') +
      fingerprint(JSON.stringify([messages, rule ?? '', max]));
    const known = await store.get('fills', key);
    if (known !== undefined) {
      model.known++;
      return known;
    }
    const t = performance.now();
    const clean = s => s.replace(/^<think>\s*(<\/think>\s*|$)/, '');
    const reply = await engine.chat.completions.create({
      messages,
      ...(hear ? { stream: true } : {}),
      temperature: 0,
      max_tokens: max,
      ...(rule ? { response_format: { type: 'grammar', grammar: rule } } : {}),
      ...(id.startsWith('Qwen') ? { extra_body: { enable_thinking: false } } : {})
    });
    let said = '';
    if (hear)
      for await (const part of reply) {
        said += part.choices[0]?.delta?.content ?? '';
        hear(clean(said));
      }
    else said = reply.choices[0].message.content ?? '';
    const text = clean(said);
    model.asked++;
    model.seconds += (performance.now() - t) / 1000;
    await store.put('fills', text, key);
    return text;
  };
  model.known = model.asked = model.seconds = 0;
  Object.defineProperty(model, 'id', { value: id });
  return model;
}
