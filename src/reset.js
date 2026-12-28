/* ---------- start completely fresh ----------
   Clears what this page and the older versions keep in the browser. A downloaded model is kept elsewhere by its library
   and stays. */
$('wipe').onclick = () => {
  $('wipenote').textContent = '';
  $('wipebox').showModal();
};
$('wipeno').onclick = () => $('wipebox').close();
$('wipemap').onclick = async () => {
  const own = guest?.map ?? map;
  await saveFile(`thought-map-${own.seed}-after-${own.puzzlesSeen}.json`, saveMap(own), 'application/json');
  $('wipenote').textContent = $('filenote').textContent;
};
$('wipesave').onclick = async () => {
  await saveRows('thought-map-everything', [...(await ownRows(guest?.map ?? map)), ...(await queueRows())]);
  $('wipenote').textContent = $('filenote').textContent;
};
$('wipeyes').onclick = async () => {
  for (const b of $('wipebox').querySelectorAll('button')) b.disabled = true;
  $('wipenote').textContent = 'Clearing.';
  if (running) {
    halt();
    await Promise.race([idle, new Promise(r => setTimeout(r, 4000))]);
  }
  for (const s of [store, shelf]) {
    const db = s.db;
    s.db = null;
    db?.close();
  } // whatever is still finishing can no longer save
  const names = new Set(['thought-map-2', 'thought-map-2.1', 'thought-map-shared', 'thought-map-queue']);
  let failed = false;
  await Promise.all(
    [...names].map(
      name =>
        new Promise(done => {
          const q = indexedDB.deleteDatabase(name);
          q.onsuccess = done;
          q.onerror = () => {
            failed = true;
            done();
          };
          q.onblocked = () => {
            $('wipenote').textContent =
              'Another Map-First Reasoning page is open. Close it, and this finishes by itself.';
          };
        })
    )
  );
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith('thought-views-')) localStorage.removeItem(k);
  } catch {
    /* nothing was kept there */
  }
  if (failed) {
    $('wipenote').textContent = 'The browser did not let everything go. Reload the page and try again.';
    return;
  }
  location.reload();
};
