/* ---------- backups: the queue's results as files in a folder that the person picks once ----------
   A backup is what "Save everything" saves. It is written after each finished map, every 30 minutes in between, and
   when the queue ends or is paused. Only the newest few stay. The page deletes nothing but backups it wrote itself, and
   only after the new one is whole. Chrome may take the folder away again, for example after a restart: Start asks for
   it back, and until then backups go to Downloads. */
const KEEP = 3;
const EVERY = 30 * 60e3;
const GAP = 5 * 60e3;
// GAP: maps without a model finish every few seconds. APART: Downloads can't be tidied by the page
const APART = 2 * 3600e3;
const canBackUp = !!window.showDirectoryPicker && !FRAMED;
let backs = { folder: null, mine: [], at: 0 };
let backNote = '';
let finishedThen = 0;
let sentAt = 0;
let from = Date.now(); // from: when the page opened, or the folder was picked
const keepBacks = () => shelf.put('state', backs, 'backups');
const mapsDone = () =>
  jobs
    .filter(j => j.kind === 'compare')
    .reduce(
      (n, j) => n + seenRuns(j).reduce((k, r) => k + r.maps.filter(m => doneIn(m) >= sizesOf(j).map).length, 0),
      0
    );
/* The lines of a backup, some at a time, so that a long night's log is never in memory all at once. */
async function* backupLines() {
  const { head, maps } = queueParts();
  const lines = rows => rows.map(r => JSON.stringify(r) + '\n').join('');
  yield lines(head());
  for (let after; ;) {
    const range = after && IDBKeyRange.lowerBound(after, true);
    const keys = (await shelf.run('log', 'readonly', s => s.getAllKeys(range, 300))) ?? [];
    if (!keys.length) break;
    yield lines(await shelf.run('log', 'readonly', s => s.getAll(IDBKeyRange.bound(keys[0], keys.at(-1)))));
    after = keys.at(-1);
  }
  for (const row of maps()) yield lines([row]);
}
async function writeBackup() {
  const name = `map-backup-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.jsonl`;
  const file = await backs.folder.getFileHandle(name, { create: true });
  const out = await file.createWritable();
  try {
    for await (const text of backupLines()) await out.write(text);
    await out.close();
  } catch (e) {
    await out.abort().catch(() => {});
    await backs.folder.removeEntry(name).catch(() => {});
    throw e;
  }
  backs.mine = [...backs.mine.filter(n => n !== name), name];
  backs.at = Date.now();
  // it may be gone already
  while (backs.mine.length > KEEP) await backs.folder.removeEntry(backs.mine.shift()).catch(() => {});
  await keepBacks();
  backNote = '';
}
/* Never stops the queue: what goes wrong is said in the line under the buttons. */
async function backUp(now = false) {
  if (!backs.folder) return;
  const since = Date.now() - Math.max(backs.at, sentAt, from);
  const done = mapsDone();
  if (!now && !(since > EVERY || (done > finishedThen && since > GAP))) return;
  finishedThen = done;
  try {
    await writeBackup();
  } catch (e) {
    console.error(e);
    backNote =
      e?.name === 'NotAllowedError'
        ? 'Chrome has closed the backup folder to this page.'
        : e?.name === 'NotFoundError'
          ? 'The backup folder is gone.'
          : e?.name === 'QuotaExceededError'
            ? 'The disk with the backup folder is full.'
            : `The backup failed: ${e?.message ?? e}.`;
    if (e?.name !== 'QuotaExceededError' && Date.now() - sentAt > APART) {
      try {
        await saveRows('map-backup', await queueRows());
        sentAt = Date.now();
      } catch (x) {
        console.error(x);
      }
    }
  }
  drawBacks();
}
/* Start and Allow are clicks, and Chrome only answers this after one. */
async function openFolder() {
  try {
    if (backs.folder && (await backs.folder.requestPermission?.({ mode: 'readwrite' })) === 'granted') backNote = '';
  } catch (e) {
    console.error(e);
  }
  drawBacks();
}
function drawBacks() {
  $('backline').hidden = !canBackUp;
  const ago = Date.now() - backs.at;
  $('backsay').textContent = !backs.folder
    ? 'No automatic backups yet.'
    : backNote
      ? backNote + (sentAt ? ' Backups go to Downloads until you allow it again.' : '')
      : !backs.at
        ? `Backups go to ${backs.folder.name}. The newest ${KEEP} are kept.`
        : `Backed up ${ago < 90e3 ? 'just now' : clock(ago / 1000) + ' ago'} to ${backs.folder.name}. The newest ${KEEP} are kept.`;
  $('backpick').textContent = backs.folder ? 'Change folder' : 'Choose a folder';
  $('backok').hidden = !(backs.folder && backNote);
}
$('backok').onclick = async () => {
  await openFolder();
  if (!backNote) await backUp(true);
};
$('backpick').onclick = async () => {
  let folder;
  try {
    folder = await window.showDirectoryPicker({ id: 'map-backups', mode: 'readwrite', startIn: 'documents' });
  } catch (e) {
    if (e?.name !== 'AbortError') {
      backNote = `Chrome did not open that folder: ${e?.message ?? e}`;
      drawBacks();
    }
    return;
  }
  backs = { folder, mine: [], at: 0 };
  sentAt = 0;
  from = Date.now();
  backNote = '';
  await keepBacks();
  drawBacks();
  if (jobs.some(j => j.spent)) await backUp(true);
};
async function openBacks() {
  try {
    backs = (await shelf.get('state', 'backups')) ?? backs;
    finishedThen = mapsDone();
    if (backs.folder && (await backs.folder.queryPermission?.({ mode: 'readwrite' })) !== 'granted')
      backNote = 'Chrome asks for your OK again, when you press Start or Allow.';
  } catch (e) {
    console.error(e);
  }
  drawBacks();
}
drawBacks(); // at once, so the line takes its room before the saved folder is read and nothing below it moves
setInterval(() => {
  if (backs.at) drawBacks();
}, 60e3);
