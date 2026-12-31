/* ===== LLMs as plain files in a folder the person picks =====
   Every page opened from disk can use that folder, so none downloads an LLM twice. The files lie as on Hugging Face:
   <folder>/<maker>/<LLM>/<file>. experiments/thinking/page/ uses the same layout and the same remembered folder, so
   change neither here alone.
   `caches` below stands in the place of the browser's own for WebLLM, which comes after it in the same script, and the
   checker asks for it by name. So both read and write the folder without knowing it. Small files from elsewhere stay in
   the browser's own store, and so does everything in a browser that can't open folders. The page never deletes anything
   in the folder. */
const llmFolder = (() => {
  const own = globalThis.caches;
  const canPick = !!own && typeof window.showDirectoryPicker === 'function' && window.top === window.self;
  let folder = null;

  /* The browser remembers the folder under one name for all pages opened from disk. */
  const shelf = async (mode, work) => {
    const base = await new Promise((ok, no) => {
      const q = indexedDB.open('llm-folder', 1);
      q.onupgradeneeded = () => q.result.createObjectStore('folder');
      q.onsuccess = () => ok(q.result);
      q.onerror = () => no(q.error);
    });
    const t = base.transaction('folder', mode);
    const q = work(t.objectStore('folder'));
    // done only once it is stored: a page that closes in the middle of storing a folder can take the browser with it
    return new Promise((ok, no) => {
      t.oncomplete = () => ok(q.result);
      t.onerror = t.onabort = () => no(t.error);
    }).finally(() => base.close());
  };
  const recalled = canPick
    ? shelf('readonly', s => s.get('folder')).then(
        kept => {
          folder ??= kept ?? null;
        },
        e => console.warn(e)
      )
    : Promise.resolve();
  async function pick() {
    folder = await window.showDirectoryPicker({ id: 'llms', mode: 'readwrite', startIn: 'documents' });
    await shelf('readwrite', s => s.put(folder, 'folder')).catch(e => console.warn(e));
  }
  /* The folder may have been moved or deleted since. */
  async function stands() {
    try {
      await folder.keys().next();
      return true;
    } catch (e) {
      if (e.name === 'NotFoundError') return false;
      throw e;
    }
  }
  /* Call this from a click: the browser may ask again whether the page may use the folder, or for a new one. */
  async function ready() {
    if (!canPick) return;
    await recalled;
    const may = folder && ((await folder.requestPermission?.({ mode: 'readwrite' })) ?? 'granted') === 'granted';
    if (!(may && (await stands()))) await pick();
  }

  const urlOf = request => String(request?.url ?? request);
  const placeOf = url => {
    const m = url.match(/^https:\/\/huggingface\.co\/([^/]+)\/([^/]+)\/resolve\/[^/]+\/([^?#]+)/);
    return m && [m[1], m[2], ...m[3].split('/')].map(decodeURIComponent);
  };
  async function handle(place, create) {
    let at = folder;
    for (const name of place.slice(0, -1)) at = await at.getDirectoryHandle(name, { create });
    return at.getFileHandle(place.at(-1), { create });
  }
  const WHY = {
    NotAllowedError: 'The browser has closed the LLM folder to this page',
    NotFoundError: 'The LLM folder is gone',
    QuotaExceededError: 'The disk with the LLM folder is full'
  };
  const plainly = e => (WHY[e?.name] ? new Error(WHY[e.name], { cause: e }) : e);
  async function look(place) {
    try {
      const file = await (await handle(place, false)).getFile();
      // An empty file is what a broken-off download leaves behind
      return file.size ? new Response(file, { headers: { 'content-length': file.size } }) : undefined;
    } catch (e) {
      if (e.name === 'NotFoundError') return undefined;
      throw plainly(e);
    }
  }
  /* The browser puts a file in its place only once all of it has arrived. */
  async function write(place, response) {
    try {
      await response.body.pipeTo(await (await handle(place, true)).createWritable());
    } catch (e) {
      throw plainly(e);
    }
  }
  /* Hugging Face sometimes asks for a pause. */
  async function patient(request) {
    for (const wait of [5, 20, 60]) {
      const response = await fetch(request);
      if (response.status !== 429 && response.status < 500) return response;
      await new Promise(r => setTimeout(r, wait * 1000));
    }
    return fetch(request);
  }

  /* What a library sees: one of the browser's stores, with the LLM's files in the folder instead. */
  const over = browser => ({
    async match(request) {
      const url = urlOf(request);
      const place = folder && placeOf(url);
      if (!place) return browser.match(request);
      const there = await look(place);
      if (there) return there;
      const kept = await browser.match(url); // downloaded before there was a folder: move it over
      if (!kept) return undefined;
      await write(place, kept);
      const moved = await look(place);
      if (moved) await browser.delete(url);
      return moved;
    },
    async add(request) {
      const place = folder && placeOf(urlOf(request));
      if (!place) return browser.add(request);
      const response = await patient(request);
      if (!response.ok) throw new TypeError(`${response.status} for ${urlOf(request)}`);
      await write(place, response);
    },
    async put(request, response) {
      const place = folder && placeOf(urlOf(request));
      return place ? write(place, response) : browser.put(request, response);
    },
    keys: () => browser.keys(),
    delete: request => browser.delete(request)
  });
  return {
    canPick,
    recalled,
    pick,
    ready,
    name: () => folder?.name ?? null,
    caches: own && { open: async name => over(await own.open(name)) }
  };
})();
window.llmFolder = llmFolder;
const caches = llmFolder.caches;
