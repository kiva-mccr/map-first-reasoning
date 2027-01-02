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
  both: ['Everything and the thinking puzzles', [...PRACTICE, ...THINKING.puzzles]],
  rooms: ['The escape rooms', ROOMS.puzzles],
  every: ['Everything, the thinking puzzles and the escape rooms', [...PRACTICE, ...THINKING.puzzles, ...ROOMS.puzzles]]
};
/* Each menu: how to read it and how to set it. Most only show one setting, so these say which. */
const setting = key => [
  () => SET[key],
  v => {
    SET[key] = v;
  }
];
const number = key => [
  () => String(SET[key]),
  v => {
    SET[key] = Number(v);
  }
];
const rule = key => [
  () => HOW[key],
  v => {
    HOW[key] = v;
  }
];
/* The same menu, with something to do after each change. */
const then = ([get, set], after) => [
  get,
  v => {
    set(v);
    after();
  }
];
const SWITCH = {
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
  fills: then(rule('fills'), () => fromMemory()),
  story: rule('story'),
  starter: setting('starter'),
  askwhen: setting('askWhen'),
  notes: then(setting('notes'), () => coachRules()),
  askmore: setting('askMore'),
  thinking: setting('lessons'),
  settled: setting('unused'),
  kin: setting('kin'),
  idle: setting('idle'),
  dream: setting('dream'),
  whole: setting('whole'),
  howsure: setting('howSure'),
  useboard: setting('board'),
  chains: setting('chains'),
  rooms: setting('rooms'),
  sums: setting('sums'),
  patterns: setting('patterns'),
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
  steps: setting('steps'),
  names: setting('names'),
  blame: number('earlyBlame'),
  fade: setting('fade'),
  luck: number('luck'),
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
  runout: setting('runOut'),
  hormone: setting('hormone'),
  curious: number('curious'),
  slips: rule('slips'),
  repeat: rule('repeat'),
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
const STUCK_ONLY = [
  'starter',
  'askwhen',
  'notes',
  'askmore',
  'story',
  'thinking',
  'kin',
  'idle',
  'dream',
  'whole',
  'howsure',
  'useboard',
  'chains',
  'rooms',
  'lessons'
];
const MODEL_ONLY = ['fills', 'reading', ...STUCK_ONLY];
// the puzzle table reads nothing, and the coach only knows maps that think alone
const unused = id =>
  (using() ? TABLE_ONLY : MODEL_ONLY).includes(id) ||
  (STUCK_ONLY.includes(id) && !helping()) ||
  (['coach', 'settled'].includes(id) && !!filler()) ||
  (id === 'lessons' && !canAskLessons()) ||
  (id === 'chains' && SET.board !== 'on');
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
    whole: 'off',
    howsure: 'off',
    useboard: 'off',
    chains: 'off',
    rooms: 'off',
    sums: 'exact',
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
    whole: 'off',
    howsure: 'off',
    useboard: 'off',
    chains: 'off',
    rooms: 'off',
    sums: 'written',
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
    whole: 'off',
    howsure: 'off',
    useboard: 'off',
    chains: 'off',
    rooms: 'off',
    sums: 'written',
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
