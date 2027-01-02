/* ===== The model as a swappable part, and the store that remembers what it wrote =====
   The model is frozen and always takes its likeliest word, so the same request gives the same sentence.
   Each request is therefore asked once per model and remembered in this browser. */
const MODELS = /*{{src/models.json}}*/;
/* Everything the page knows about each model stands in models.json, so a new one is a new line there: what the browser
   downloads, "needs", the memory each form takes on the graphics card in GB as the library lists it, and "seconds", how
   long a request took on the laptop the time estimates start from.
   "piece", if it has one: the model reads long requests in pieces of that many tokens. Windows resets a graphics card that
   is busy with one piece of work for about two seconds, and a large model on an older card gets close to that.
   Each model comes in two forms. f16 is smaller and faster, but needs a graphics card that can count with half the usual
   digits. Older cards, such as NVIDIA's GTX 10 series, get f32. The two can word an answer differently, so what one
   wrote is never used for the other. */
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
   and remembered. A request can bring its own hear. Several may run at once, and seconds counts that time once. */
function asModel(engine, id, alive = () => true, hear = null, remember = () => false) {
  let busy = 0;
  let since = 0;
  const model = async (messages, rule, max = 80, heard = hear) => {
    if (!alive()) throw new Stopped();
    const once = remember();
    if (engine.keeps) engine.keeps.on = once;
    const key =
      id +
      (engine.form && engine.form !== 'f16' ? `|${engine.form}` : '') +
      (once ? '|two parts|' : '|') +
      fingerprint(JSON.stringify([messages, rule ?? '', max]));
    const known = await store.get('fills', key);
    if (known !== undefined) {
      model.known++;
      return known;
    }
    if (!busy++) since = performance.now();
    const clean = s => s.replace(/^<think>\s*(<\/think>\s*|$)/, '');
    let said = '';
    try {
      const reply = await engine.chat.completions.create({
        messages,
        ...(heard ? { stream: true } : {}),
        temperature: 0,
        max_tokens: max,
        ...(rule ? { response_format: { type: 'grammar', grammar: rule } } : {}),
        ...(id.startsWith('Qwen') ? { extra_body: { enable_thinking: false } } : {})
      });
      if (heard)
        for await (const part of reply) {
          said += part.choices[0]?.delta?.content ?? '';
          heard(clean(said));
        }
      else said = reply.choices[0].message.content ?? '';
    } finally {
      const now = performance.now();
      model.seconds += (now - since) / 1000;
      since = now;
      busy--;
    }
    const text = clean(said);
    model.asked++;
    await store.put('fills', text, key);
    return text;
  };
  model.known = model.asked = model.seconds = 0;
  Object.defineProperty(model, 'id', { value: id });
  return model;
}
