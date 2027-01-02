/* ---------- the model ---------- */
$('model').append(new Option('No model: the puzzle table fills the blanks', 'none'));
for (const { id, name, download } of MODELS) $('model').append(new Option(`${name}, ${download}`, id));
const HOME = location.protocol === 'file:' || ['127.0.0.1', 'localhost'].includes(location.hostname);
const FRAMED = window.top !== window.self;
const trouble = t => {
  $('trouble').hidden = !t;
  $('trouble').textContent = t;
};
let small16 = false;
let canLoad = null; // null until a model is first asked for
/* Chrome can lose the graphics chip after hours of work, and gives it back once all of Chrome restarts. */
const chipAdvice = () =>
  FRAMED || !HOME
    ? 'Open the saved file in Chrome.'
    : !/Chrome\//.test(navigator.userAgent)
      ? 'Open this file in Chrome.'
      : 'Restart Chrome: type chrome://restart in the address bar, which opens your tabs again. Then try once more.';
const never = () =>
  FRAMED || !HOME
    ? ''
    : ` If it never worked on this computer, update Chrome and the graphics driver${/Linux/.test(navigator.userAgent) ? ', and turn on “Unsafe WebGPU Support” at chrome://flags' : ''}.`;
const form = () => (small16 ? 'f16' : 'f32');
const needs = id => `about ${MODELS.find(m => m.id === id).needs[form()]} GB of the graphics card’s memory`;
/* What to do when a model did not load. A card that is too small says so in many ways, but nearly always with one of
   these words. */
const loadAdvice = (id, why) =>
  /LLM folder/.test(why)
    ? 'Then load the model again.'
    : !/memory|buffer|alloc|device|lost|GPU/i.test(why)
      ? 'Check the connection, and that nothing blocks huggingface.co or raw.githubusercontent.com.'
      : `The graphics card may be out of memory: this model needs ${needs(id)}. Close other tabs and programs that use the card, then try again.${id === MODELS[0].id ? '' : ` If that fails, choose ${MODELS[0].name}, which needs ${needs(MODELS[0].id)}.`}`;
async function look() {
  if ($('model').value === 'none' || outside() || canLoad !== null) return;
  canLoad = false;
  if (FRAMED || !HOME)
    trouble(
      'This page is open inside a preview, which blocks the model download. Save the file, then open the saved file in Chrome.'
    );
  const gpu = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' });
  if (!gpu) {
    trouble(`This browser offers no graphics chip the model can use. ${chipAdvice()}${never()}`);
    return;
  }
  small16 = gpu.features.has('shader-f16');
  canLoad = true;
  buttons();
}
$('loadmodel').onclick = () => loadModel($('model').value);
/* Loads a model and says whether that worked. */
async function loadModel(base) {
  if (outside()) return connect(base);
  const no = await askFolder();
  if (no) {
    trouble(no);
    return false;
  }
  loading = true;
  buttons();
  trouble('');
  $('loadbar').hidden = false;
  try {
    if (engine) {
      const old = engine;
      engine = null;
      modelId = null;
      buttons();
      await old.unload();
    }
    engine = await window.makeEngine(`${base}-q4${form()}_1-MLC`, p => {
      $('loadfill').style.width = Math.round(p.progress * 100) + '%';
      $('modelnote').textContent = p.text;
    });
    engine.form = form();
    modelId = base;
    try {
      const [pipeline] = engine.loadedModelIdToPipeline.values();
      engine.keeps = keepExamples(pipeline);
      const { piece } = MODELS.find(m => m.id === base);
      if (piece < pipeline.prefillChunkSize) pipeline.prefillChunkSize = piece;
    } catch (e) {
      console.warn(e);
    }
    modelNote();
  } catch (e) {
    engine = null;
    modelId = null;
    const why = String(e?.message ?? e).replace(/\.$/, '');
    trouble(`The model did not load. ${why}. ${loadAdvice(base, why)}`);
    $('modelnote').textContent = '';
  }
  $('loadbar').hidden = true;
  loading = false;
  buttons();
  draw();
  return ready();
}
/* Takes the LLM that runs outside Chrome. One that Chrome had loaded makes room, since a card seldom holds both. */
async function connect(base) {
  loading = true;
  buttons();
  trouble('');
  try {
    const found = await outsideLLM(base);
    const old = engine;
    engine = found;
    modelId = base;
    await old?.unload();
  } catch (e) {
    trouble(
      `${e.message}. Start “${STARTS[base]}”, wait until its window says that the LLM is ready, and press ${inQueue() ? 'Start here' : 'Connect'} again. If Chrome asks whether this page may reach programs on this computer, allow it.`
    );
  }
  loading = false;
  modelNote();
  buttons();
  draw();
  return ready();
}
