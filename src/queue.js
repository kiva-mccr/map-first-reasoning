/* ---------- the queue: one button that works through a list of questions (plan.js has the plan format and the sums)
   ----------
   It has its own maps and its own store. While it runs, the map and the thread on the page show the queue's map, and
   they stay on it after a pause until something else on the page is used. The person's own map waits in guest and is
   put back untouched. */
// the switches that change how a map thinks or learns
const RULES = Object.keys(SWITCH).filter(id => !(id in SIDES.table) || id === 'steps');
const shelf = makeStore('thought-map-queue', db => {
  for (const name of ['state', 'runs', 'log']) db.createObjectStore(name);
});
const HELD_BACK = ['story', 'wording', 'mix'].flatMap(HELD);
const newFor = set =>
  ({
    short: FRESH,
    thinking: THINKING.held,
    both: [...HELD_BACK, ...THINKING.held],
    rooms: ROOMS.held,
    every: [...HELD_BACK, ...THINKING.held, ...ROOMS.held]
  })[set] ?? HELD_BACK;
const sizesOf = job => sizeOf(job, SETS[job.puzzles][1].length, newFor(job.puzzles).length);
MEM.alsoKnown([...MEANING.WORDED, ...PUBLIC_PRACTICE]); // so that it can say it practised questions like these
/* What a side practises on, and how many of its maps are finished. */
const schoolIn = (job, i) => (job.kind === 'public' ? schoolOf(job.sides[i]) : SETS[job.puzzles][1]);
const finishedIn = job =>
  job.kind === 'speed'
    ? 0
    : seenRuns(job).reduce(
        (n, r, i) =>
          n + r.maps.filter(m => (job.kind === 'public' ? endedIn(job, i, m) : doneIn(m) >= sizesOf(job).map)).length,
        0
      );
const SPEED = /*{{src/speed-requests.json}}*/;
let jobs = [];
let runs = {};
let keeps = {};
let look1 = null;
let queueNote = '';
let place = 'chrome'; // where the queue's LLM runs
const waiting = () => jobs.find(j => !j.over);
const keyOf = (job, side) => job.id + '|' + side;
const inQueue = () => running === 'queue';
const saveJobs = () => shelf.put('state', { jobs, keeps, place }, 'queue');
/* A speed check times Chrome, and an LLM without a start file can only run there. */
const queueOutside = job => place === 'outside' && !!job && job.kind !== 'speed' && Object.hasOwn(STARTS, job.model);
const planRules = {
  models: MODELS.map(m => m.id),
  sets: Object.keys(SETS),
  publicSides: PUBLIC_SIDES,
  publicEach: PUBLIC_EACH,
  tableOnly: TABLE_ONLY,
  modelOnly: MODEL_ONLY,
  modelSets: ['worded', 'rooms', 'every'],
  get menus() {
    return Object.fromEntries([...RULES, 'practice'].map(id => [id, [...$(id).options].map(o => o.value)]));
  },
  fill(model, base) {
    const p = PRESETS[base];
    return (
      p &&
      Object.fromEntries(
        [...RULES, 'practice']
          .filter(id => !(model === 'none' ? MODEL_ONLY : TABLE_ONLY).includes(id))
          .map(id => [id, p[id] ?? SIDES0[model === 'none' ? 'table' : 'model'][id]])
      )
    );
  }
};
const SIDES0 = structuredClone(START);
let serial = 0;
/* A speed check goes ahead of whatever is not running, because the jobs after it use what it finds. */
const addJobs = list => {
  for (const j of list) {
    const now = inQueue() ? jobs.indexOf(waiting()) : -1;
    const next = jobs.findIndex((o, i) => !o.over && i !== now && o.kind !== 'speed');
    jobs.splice(j.kind === 'speed' && next >= 0 ? next : jobs.length, 0, {
      ...j,
      id: Date.now().toString(36) + '-' + ++serial,
      spent: 0,
      over: false
    });
  }
};

/* ----- the page's own map steps aside, and comes back ----- */
function stepAside() {
  guest ??= {
    map,
    th,
    seenHop,
    picked,
    model: $('model').value,
    rules: Object.fromEntries(RULES.map(id => [id, SWITCH[id][0]()]))
  };
  picked = null;
  lit = null;
  $('web').style.minHeight = $('web').style.height;
} // the queue's maps may show fewer steps, and the page should not jump
function stepBack() {
  if (!guest) return;
  const g = guest;
  guest = null;
  $('web').style.minHeight = '';
  ({ map, th, seenHop, picked } = g);
  lit = null;
  $('model').value = g.model;
  fromMemory();
  for (const id of RULES) SWITCH[id][1](g.rules[id]);
  $('puzzle').value = th.puzzle.id;
  modelNote();
  buttons();
  draw();
}
/* Anything on the page that works on the person's own map brings that map back first. Saving a map saves the one on
   show. */
const OWN = '.controls button:not(#save),#runtests,#copy,#loadmodel,#ownmap';
document.addEventListener(
  'click',
  e => {
    if (guest && !running && e.target.closest?.(OWN)) stepBack();
  },
  true
);
document.addEventListener(
  'pointerdown',
  e => {
    if (guest && !running && e.target.closest?.('#switches,#setups,.top select,#model')) stepBack();
  },
  true
);
document.addEventListener(
  'focusin',
  e => {
    if (guest && !running && e.target.closest?.('#switches select,#setups input,.top select,#model')) stepBack();
  },
  true
);

/*{{src/queue/run.js}}*/
/*{{src/public/run.js}}*/
/*{{src/public/show.js}}*/
/*{{src/queue/show.js}}*/
/*{{src/queue/plans.js}}*/
