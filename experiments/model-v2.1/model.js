/* ===== The model as a swappable part, and the store that remembers what it wrote =====
   The model is frozen and always takes its likeliest word, so the same request gives the same sentence.
   Each request is therefore asked once per model and remembered in this browser. */
const MODELS = [['Qwen3-0.6B', 'Qwen3 0.6B, about 340 MB'], ['Llama-3.2-1B-Instruct', 'Llama 3.2 1B, about 700 MB'], ['Qwen3.5-2B', 'Qwen3.5 2B, about 1,060 MB, slower']];
const store = {
  db: null,
  open() { return new Promise((ok, no) => { const q = indexedDB.open('thought-map-2.1', 1); q.onupgradeneeded = () => { q.result.createObjectStore('fills'); q.result.createObjectStore('log', { autoIncrement: true }); q.result.createObjectStore('state'); }; q.onsuccess = () => { store.db = q.result; ok(); }; q.onerror = () => no(q.error); }); },
  run(name, mode, work) { return new Promise((ok, no) => { if (!store.db) { ok(undefined); return; } const t = store.db.transaction(name, mode, { durability: 'relaxed' }), q = work(t.objectStore(name)); t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => no(t.error); }); },
  get: (name, key) => store.run(name, 'readonly', s => s.get(key)),
  put: (name, value, key) => store.run(name, 'readwrite', s => key === undefined ? s.add(value) : s.put(value, key)),
  all: name => store.run(name, 'readonly', s => s.getAll()),
  count: name => store.run(name, 'readonly', s => s.count())
};
function hash(text) {                              // 106 bits, plenty to tell requests apart
  const part = seed => { let a = 0xdeadbeef ^ seed, b = 0x41c6ce57 ^ seed; for (let i = 0; i < text.length; i++) { const c = text.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909); return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36); };
  return part(1) + part(2);
}
class Stopped extends Error {}
/* Wraps a loaded engine as model(messages, grammar, max) -> text. alive() is asked before every request, so a run can be stopped. */
function asModel(engine, id, alive = () => true) {
  const model = async (messages, rule, max = 80) => {
    if (!alive()) throw new Stopped();
    const key = id + '|' + hash(JSON.stringify([messages, rule ?? '', max])), known = await store.get('fills', key);
    if (known !== undefined) { model.known++; return known; }
    const t = performance.now(), reply = await engine.chat.completions.create({ messages, temperature: 0, max_tokens: max, ...(rule ? { response_format: { type: 'grammar', grammar: rule } } : {}), ...(id.startsWith('Qwen') ? { extra_body: { enable_thinking: false } } : {}) });
    const text = (reply.choices[0].message.content ?? '').replace(/^<think>\s*<\/think>\s*/, '');
    model.asked++; model.seconds += (performance.now() - t) / 1000; await store.put('fills', text, key); return text;
  };
  model.known = model.asked = model.seconds = 0; Object.defineProperty(model, 'id', { value: id }); return model;
}
