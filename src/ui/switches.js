/* ---------- the switches ----------
   The map's rules sit in SET, so the tests on this page use them too. The rest sit in HOW. */
const canHelp = 'fill' in SET; // whether the engine can fill blanks from the map's memory
const HOW = {
  fills: 'every',
  story: 'exact',
  coach: false,
  lessons: false,
  slips: 'mixed',
  repeat: 'check',
  back: true,
  grow: null
};
const SETS = {
  all: ['Everything', PRACTICE],
  easy: ['The easy ones', OLD],
  harder: ['The harder ones', HARDER],
  short: ['The short stories', SHORT],
  worded: ['The harder ones, in new words', MEANING.WORDED],
  thinking: ['The thinking puzzles', THINKING.puzzles],
  both: ['Everything and the thinking puzzles', [...PRACTICE, ...THINKING.puzzles]]
};
const SWITCH = {
  // each menu: how to read it and how to set it
  coach: [
    () => (HOW.coach ? SET.coach : 'off'),
    v => {
      HOW.coach = v !== 'off';
      if (HOW.coach) SET.coach = v;
      coachRules();
    }
  ],
  lessons: [
    () => (HOW.lessons ? 'on' : 'off'),
    v => {
      HOW.lessons = v === 'on';
      coachRules();
    }
  ],
  fills: [
    () => HOW.fills,
    v => {
      HOW.fills = v;
      fromMemory();
    }
  ],
  story: [
    () => HOW.story,
    v => {
      HOW.story = v;
    }
  ],
  starter: [
    () => SET.starter,
    v => {
      SET.starter = v;
    }
  ],
  askwhen: [
    () => SET.askWhen,
    v => {
      SET.askWhen = v;
    }
  ],
  notes: [
    () => SET.notes,
    v => {
      SET.notes = v;
      coachRules();
    }
  ],
  askmore: [
    () => SET.askMore,
    v => {
      SET.askMore = v;
    }
  ],
  thinking: [
    () => SET.lessons,
    v => {
      SET.lessons = v;
    }
  ],
  settled: [
    () => SET.unused,
    v => {
      SET.unused = v;
    }
  ],
  kin: [
    () => SET.kin,
    v => {
      SET.kin = v;
    }
  ],
  idle: [
    () => SET.idle,
    v => {
      SET.idle = v;
    }
  ],
  dream: [
    () => SET.dream,
    v => {
      SET.dream = v;
    }
  ],
  patterns: [
    () => SET.patterns,
    v => {
      SET.patterns = v;
    }
  ],
  set: [
    () => setName,
    v => {
      setName = v;
      practising = SETS[v][1];
    }
  ],
  practice: [
    () => order,
    v => {
      order = v;
    }
  ],
  steps: [
    () => SET.steps,
    v => {
      SET.steps = v;
    }
  ],
  names: [
    () => SET.names,
    v => {
      SET.names = v;
    }
  ],
  blame: [
    () => String(SET.earlyBlame),
    v => {
      SET.earlyBlame = Number(v);
    }
  ],
  fade: [
    () => SET.fade,
    v => {
      SET.fade = v;
    }
  ],
  luck: [
    () => String(SET.luck),
    v => {
      SET.luck = Number(v);
    }
  ],
  back: [
    () => (HOW.back ? 'yes' : 'no'),
    v => {
      HOW.back = v === 'yes';
    }
  ],
  reading: [
    () => reading,
    v => {
      reading = v;
    }
  ],
  runout: [
    () => SET.runOut,
    v => {
      SET.runOut = v;
    }
  ],
  hormone: [
    () => SET.hormone,
    v => {
      SET.hormone = v;
    }
  ],
  curious: [
    () => String(SET.curious),
    v => {
      SET.curious = Number(v);
    }
  ],
  slips: [
    () => HOW.slips,
    v => {
      HOW.slips = v;
    }
  ],
  repeat: [
    () => HOW.repeat,
    v => {
      HOW.repeat = v;
    }
  ],
  growth: [
    () => HOW.grow?.join(',') ?? '',
    v => {
      HOW.grow = v ? v.split(',') : null;
    }
  ]
};
// a model makes its own mistakes, repeats itself word for word, and is too slow to try out new patterns
const TABLE_ONLY = ['slips', 'repeat', 'growth'];
// about the map's own memory, which only Lifeline uses
const STUCK_ONLY = ['starter', 'askwhen', 'notes', 'askmore', 'story', 'thinking', 'kin', 'idle', 'dream', 'lessons'];
const MODEL_ONLY = ['fills', 'reading', ...STUCK_ONLY];
// the puzzle table reads nothing, and the coach only knows maps that think alone
const unused = id =>
  (using() ? TABLE_ONLY : MODEL_ONLY).includes(id) ||
  (STUCK_ONLY.includes(id) && !helping()) ||
  (['coach', 'settled'].includes(id) && !!filler()) ||
  (id === 'lessons' && !canAskLessons());
/* These three start differently with a model that fills every blank. Each side keeps its own choice. */
const SIDES = {
  table: { steps: 'all', practice: 'turn', set: 'all' },
  model: { steps: 'first', practice: 'turn', set: 'short' },
  stuck: { steps: 'all', practice: 'turn', set: 'all' }
};
const PRESETS = {
  here: {
    fills: 'every',
    story: 'exact',
    starter: 'all',
    askwhen: 'stuck',
    notes: 'on',
    askmore: 'on',
    coach: 'off',
    lessons: 'off',
    thinking: 'off',
    settled: 'off',
    kin: 'off',
    idle: 'keep',
    dream: 'off',
    patterns: 'on',
    steps: null,
    practice: null,
    set: null,
    names: 'ignore',
    blame: '0.25',
    fade: 'none',
    luck: '0.25',
    back: 'yes',
    reading: 'once',
    runout: 'light',
    hormone: 'off',
    curious: '0',
    slips: 'mixed',
    repeat: 'check',
    growth: ''
  },
  1.7: {
    fills: 'every',
    story: 'exact',
    starter: 'easy',
    askwhen: 'wrong too',
    notes: 'off',
    askmore: 'off',
    coach: 'off',
    lessons: 'off',
    thinking: 'off',
    settled: 'off',
    kin: 'off',
    idle: 'keep',
    dream: 'off',
    patterns: 'off',
    steps: 'all',
    practice: 'turn',
    set: 'all',
    names: 'keep',
    blame: '0.25',
    fade: 'none',
    luck: '0.25',
    back: 'yes',
    reading: 'again',
    runout: 'none',
    hormone: 'off',
    curious: '0',
    slips: 'mixed',
    repeat: 'check',
    growth: 'merge,fade'
  },
  2.1: {
    fills: 'every',
    story: 'exact',
    starter: 'easy',
    askwhen: 'wrong too',
    notes: 'off',
    askmore: 'off',
    coach: 'off',
    lessons: 'off',
    thinking: 'off',
    settled: 'off',
    kin: 'off',
    idle: 'keep',
    dream: 'off',
    patterns: 'off',
    steps: 'first',
    practice: 'worst',
    set: 'short',
    names: 'ignore',
    blame: '1',
    fade: 'all',
    luck: '1',
    back: 'no',
    reading: 'again',
    runout: 'none',
    hormone: 'off',
    curious: '0',
    slips: 'none',
    repeat: 'once',
    growth: ''
  }
};
const START = { table: { ...SIDES.table }, model: { ...SIDES.model }, stuck: { ...SIDES.stuck } };
let reading = 'once';
let setName = 'all';
let order = 'turn';
let practising = PRACTICE;
