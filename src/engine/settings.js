/* ===== Firmware: the kinds, the templates and the settings. Changes need sign-off. ===== */
const VERSION = '2.25';
// older maps load too; whatever they did not store starts fresh. From 2.10 on a version is text, because as a number
// 2.10 is 2.1
const READS = [
  ...[1, 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 2, 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8, 2.9],
  ...'2.10 2.11 2.12 2.13 2.14 2.15 2.15.1 2.15.2 2.16 2.17 2.18 2.19 2.20 2.21 2.22 2.23 2.24 2.25'.split(' ')
];
const KINDS = ['question', 'event', 'fact', 'goal', 'note', 'choice', 'answer'];
/* A new setting starts as the rule that was there before, and the page's own choice stands in the presets of
   src/ui/switches.js. */
const SET = {
  /* Learning */
  rate: 0.1, // how far one right or wrong answer moves a strength, times how surprising it was
  maxChange: 0.35, // and the most it can move at once
  decay: 0.01, // with fade 'all', the share every strength loses after each thought
  low: 0.02, // a strength stays between low and high
  high: 0.98,
  startLow: 0.2, // a new link starts somewhere between these two
  startHigh: 0.5,
  noiseFloor: 0.1, // the least luck a pick can have; an untrusted step has more
  maxHops: 12, // steps a thought may take
  mistakeWeight: 1 / 3, // how much a remembered mistake makes a step less tempting
  earlyBlame: 0.25, // of a wrong answer, the share that reaches the steps before the one that said it
  runOut: 'light', // a thought that ran out of steps: 'light' blames every step by outBlame
  outBlame: 0.25,
  /* Hormones */
  hormone: 'off', // whether blame reaches the rest of the map, and how
  reach: 0.1, // how strongly, as a share of the usual blame
  reachHalf: 200, // thoughts until what lingers has halved
  reachMost: 12, // the most that can linger in one step
  reachNew: 5, // tries after which a question feels half as new
  feelGood: 0.1, // how much good and bad feelings make a step more or less tempting
  feelBad: 0.1,
  feelTries: 10, // with 'apart', feelings steer only in the first tries of a question
  curious: 0, // how much a step tried rarely is favoured; 0 is off
  hopeKeep: 0.98, // what stays of an old result each time a new one comes in
  fixedNoise: 0.5, // the luck of a pick when noise is 'fixed'
  trouble: 0.25, // with repeat 'trouble', the mistakes remembered at a step from which its words are checked
  shaky: 0.3, // with repeat 'noisy', the luck from which a blank is filled three times
  /* Growing patterns */
  growEvery: 100, // puzzles between two looks at the map
  keepCases: 500, // solved puzzles kept to try changes on
  minUses: 6, // uses before a step or pattern is judged
  minWin: 0.65, // share right a chain of steps needs to become a pattern
  margin: 0.02, // how much more must be right before a change is kept
  tries: 3, // changes tried at each look
  longest: 4, // steps in one pattern
  room: 14, // patterns in use at once
  quiet: 700, // puzzles a new pattern is left alone, and an unused one is kept
  /* Rules with a menu */
  fade: 'none', // what fades: 'none', 'similar' or 'all'
  names: 'ignore', // whether the names in a question count: 'ignore' or 'keep'
  steps: 'all', // which steps a map has: 'all', 'first' or 'few'
  fadeRivals: 0.1, // with fade 'similar', what the rivals lose
  luck: 0.25, // how much luck there is in a pick
  splitErrors: 0.3, // a step is split only if at least this share of its uses was wrong
  splitMargin: 0.06, // and the split needs this margin instead
  /* Lifeline */
  fill: 'given', // who fills the blanks: 'given' or 'memory'
  starter: 'easy', // the examples a new memory starts with: 'easy' or 'all'
  lessons: 'off', // the thinking lessons: 'on' or 'off'
  unused: 'off', // whether the step “Nothing left in the story changes this” may be used (unused.js)
  patterns: 'off', // whether the memory reads new wording by patterns
  askWhen: 'wrong too', // it asks the LLM when 'stuck', or when 'wrong too'
  notes: 'off', // whether it keeps notes on what the LLM wrote
  askMore: 'off', // whether it asks again about puzzles that keep failing
  pushAfter: 4, // tries before a failing puzzle is asked about
  pushMost: 6, // and the most times it is
  noteFails: 3, // wrong thoughts running after which a reply is not used again
  noteKeep: 1000, // puzzles a note lasts
  maxAsks: 8, // requests in one thought
  dropAfter: 20, // a lesson from the LLM goes after this many different failures
  dropRatio: 4, // if they are also this many times what it helped
  /* Coach */
  coach: 'learned', // 'learned', or 'random' to pick fixes by luck
  coachEvery: 50, // puzzles between two looks
  coachLooks: 200, // wrong thoughts it keeps
  coachCost: 0.03, // the most a fix may lose on other puzzles
  coachTrial: 10, // sentences a change to itself is on trial
  coachTools: 'order', // what it may use: 'order' or 'lessons'
  coachWhen: 'always', // 'always', or only when 'stuck'
  coachAsks: 6, // lines it may ask for in one lesson
  /* Since 2.14 */
  kin: 'off', // whether words join into concepts by themselves
  dream: 'off', // whether it practises on made-up puzzles
  dreamEvery: 3, // practice puzzles for each made-up one
  dreamFrom: 20, // different puzzles solved before it starts
  idle: 'keep', // lessons that never helped: 'keep' or 'aside'
  idleAfter: 6, // thoughts for each puzzle practised before one steps aside
  /* Since 2.17 */
  whole: 'off', // whether a blank may only hold whole things from the story or an earlier line
  howSure: 'off', // whether an answer says how sure it is
  /* Since 2.18 */
  sums: 'written', // who works out a total: 'written' by whoever fills the blanks, or 'exact' by the page (numbers.js)
  /* Since 2.19 */
  board: 'off', // whether facts are kept on one board, and the map looks at it to pick a step (memory/board.js)
  /* Since 2.25 */
  chains: 'off', // whether it may start another chain of thoughts when one leads nowhere (memory/chains.js); needs the board
  chainHops: 24, // steps a thought may take then
  rooms: 'off' // whether a memory is taught the escape rooms made for practice (engine/rooms.js)
};
const chainsOn = () => SET.chains === 'on' && SET.board === 'on' && SET.fill === 'memory';
const mostHops = () => (chainsOn() ? SET.chainHops : SET.maxHops);
/* A puzzle whose recent share right is below this counts as one the map can hardly ever do. */
const HOPELESS = 0.15;
