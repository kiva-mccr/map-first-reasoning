/* Keeps LLMs as plain files in a folder the user picks, so that every page can use them and none downloads them twice.
   The files lie as on Hugging Face: <folder>/<maker>/<LLM>/<file>. build.mjs puts `caches` from here in the place of the
   browser's own, so both libraries read and write the folder without knowing it. Small files from elsewhere, and
   everything in a browser that can't open folders, stay in the browser's own store. Nothing in the folder is ever deleted. */
const own = globalThis.caches;
export const canPick = typeof globalThis.showDirectoryPicker === 'function';
let folder = null;
export const folderName = () => folder?.name ?? null;

/* The browser remembers the folder under one name for all pages opened from disk. */
const shelf = async (mode, work) => {
  const base = await new Promise((yes, no) => {
    const r = indexedDB.open('llm-folder', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('folder');
    r.onsuccess = () => yes(r.result);
    r.onerror = () => no(r.error);
  });
  const t = base.transaction('folder', mode), r = work(t.objectStore('folder'));
  // Done only when it is stored, so that a page may close right after.
  return new Promise((yes, no) => {
    t.oncomplete = () => yes(r.result);
    t.onerror = t.onabort = () => no(t.error ?? r.error);
  }).finally(() => base.close());
};
export async function recall() {
  if (canPick) folder = (await shelf('readonly', s => s.get('folder')).catch(() => null)) ?? null;
}
export async function pick() {
  folder = await globalThis.showDirectoryPicker({ id: 'llms', mode: 'readwrite', startIn: 'documents' });
  await shelf('readwrite', s => s.put(folder, 'folder'));
}
/* Call this from a click: the browser may ask again whether the page may use the folder. */
export async function ready() {
  if (!canPick) return;
  if (folder && ((await folder.requestPermission?.({ mode: 'readwrite' })) ?? 'granted') === 'granted') return;
  await pick();
}

/* May the page go on without asking anyone? */
export const allowed = async () => !canPick || (!!folder && ((await folder.queryPermission?.({ mode: 'readwrite' })) ?? 'granted') === 'granted');

const urlOf = request => String(request?.url ?? request);
export const placeOf = url => {
  const m = url.match(/^https:\/\/huggingface\.co\/([^/]+)\/([^/]+)\/resolve\/[^/]+\/([^?#]+)/);
  return m && [m[1], m[2], ...m[3].split('/')].map(decodeURIComponent);
};
async function handle(place, create) {
  let at = folder;
  for (const name of place.slice(0, -1)) at = await at.getDirectoryHandle(name, { create });
  return at.getFileHandle(place.at(-1), { create });
}
async function look(place) {
  try {
    const file = await (await handle(place, false)).getFile();
    // An empty file is what a broken-off download leaves behind.
    return file.size ? new Response(file, { headers: { 'content-length': file.size } }) : undefined;
  } catch (e) {
    if (e.name === 'NotFoundError') return undefined;
    throw e;
  }
}
/* The browser puts a file in its place only once all of it has arrived. */
async function write(place, response) {
  await response.body.pipeTo(await (await handle(place, true)).createWritable());
}

/* Hugging Face sometimes asks for a pause. */
export async function patient(...what) {
  for (const wait of [5, 20, 60]) {
    const response = await fetch(...what);
    if (response.status !== 429 && response.status < 500) return response;
    await new Promise(go => setTimeout(go, wait * 1000));
  }
  return fetch(...what);
}

class Store {
  constructor(browser) {
    this.browser = browser;
  }
  async match(request) {
    const url = urlOf(request), place = folder && placeOf(url);
    if (!place) return this.browser.match(request);
    const there = await look(place);
    if (there) return there;
    // Downloaded before there was a folder: move it over.
    const kept = await this.browser.match(url);
    if (!kept) return undefined;
    await write(place, kept);
    const moved = await look(place);
    if (moved) await this.browser.delete(url);
    return moved;
  }
  async add(request) {
    const place = folder && placeOf(urlOf(request));
    if (!place) return this.browser.add(request);
    const response = await patient(request);
    if (!response.ok) throw new TypeError(`${response.status} for ${urlOf(request)}`);
    await write(place, response);
  }
  async put(request, response) {
    const place = folder && placeOf(urlOf(request));
    return place ? write(place, response) : this.browser.put(request, response);
  }
  keys() {
    return this.browser.keys();
  }
  delete(request) {
    return this.browser.delete(request);
  }
}
export const caches = { open: async name => new Store(await own.open(name)) };
