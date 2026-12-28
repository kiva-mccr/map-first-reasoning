/* needs: every entry must be in the thread; an entry that is a list means "any one of these".
   blanks: name -> [type, kinds of line it may be filled from]. "copy" takes a few words, "whole" takes a whole line,
   "open" is supplied, by the puzzle table or by the model, and marked so. "story" is any given line except the
   question. */
const CHASE = ['chases', 'chased'];
const TEMPLATES = [
  {
    id: 'event',
    name: 'Name the event',
    text: 'The event is: [X] [did] [Y].',
    needs: ['question'],
    makes: 'event',
    blanks: { X: ['copy', 'story'], did: ['copy', 'story'], Y: ['copy', 'story'] }
  },
  {
    id: 'goal',
    name: 'Name the goal',
    text: 'The question asks for [thing].',
    needs: ['question'],
    makes: 'goal',
    blanks: { thing: ['copy', 'question'] }
  },
  {
    id: 'split',
    name: 'Split the problem',
    text: 'Split [problem] into [part 1] and [part 2].',
    needs: ['question'],
    makes: 'goal',
    blanks: { problem: ['copy', 'question'], 'part 1': ['open'], 'part 2': ['open'] }
  },
  {
    id: 'runs',
    name: 'The chased one runs',
    text: 'When [X] chases [Y], [Y] runs away.',
    needs: ['event'],
    triggers: CHASE,
    makes: 'fact',
    blanks: { X: ['copy', 'event'], Y: ['copy', 'event'] }
  },
  {
    id: 'catches',
    name: 'The chaser catches',
    text: 'When [X] chases [Y], [X] catches [Y].',
    needs: ['event'],
    triggers: CHASE,
    makes: 'fact',
    blanks: { X: ['copy', 'event'], Y: ['copy', 'event'] }
  },
  {
    id: 'need',
    name: 'Work backwards',
    text: 'To find [goal], first find [need].',
    needs: ['goal'],
    makes: 'goal',
    blanks: { goal: ['copy', 'goal'], need: ['open'] }
  },
  {
    id: 'follows',
    name: 'Join two facts',
    text: 'From [fact 1] and [fact 2], it follows that [new fact].',
    needs: ['fact', 'fact'],
    makes: 'fact',
    blanks: { 'fact 1': ['whole', 'fact'], 'fact 2': ['whole', 'fact', 'event'], 'new fact': ['open'] }
  },
  {
    id: 'check',
    name: 'Check the opposite',
    text: 'Check: if not [claim], then [result].',
    needs: ['fact'],
    makes: 'fact',
    blanks: { claim: ['whole', 'fact'], result: ['open'] }
  },
  {
    id: 'similar',
    name: 'Spot what is shared',
    text: 'Both have [shared feature].',
    needs: ['question', 'past case'],
    makes: 'note',
    blanks: { 'shared feature': ['open'] }
  },
  {
    id: 'use',
    name: 'Pick by the note',
    text: 'So use [template].',
    needs: ['note'],
    makes: 'choice',
    blanks: { template: ['copy', 'note'] }
  },
  {
    id: 'answer',
    name: 'State the answer',
    text: 'So the answer is [thing].',
    needs: [['goal', 'question'], 'fact'],
    makes: 'answer',
    blanks: { thing: ['copy', 'fact'] }
  }
]
  .concat(PACK.templates)
  .map(t => ({ version: 1, kind: t.triggers ? 'knowledge' : 'method', status: 'taught', triggers: [], ...t }));
const T = Object.fromEntries(TEMPLATES.map(t => [t.id, t]));
const ASLEEP = ['similar', 'use']; // nothing yet can supply a past case, so these never run
const FROM = ['start', ...TEMPLATES.map(t => t.id).filter(i => i !== 'answer' && !ASLEEP.includes(i))];
const TO = FROM.slice(1).concat('answer');
const ADDED = new Set(PACK.templates.map(t => t.id));
const touchesNew = id => id.split('>').some(x => ADDED.has(x));
const LINK_IDS = (all => [...all.filter(id => !touchesNew(id)), ...all.filter(touchesNew)])(
  FROM.flatMap(a => TO.map(b => a + '>' + b))
); // old links keep their numbers, so old maps and old luck stay the same
