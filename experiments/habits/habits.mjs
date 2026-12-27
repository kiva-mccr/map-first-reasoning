// The habits of thinking, each as one or two steps with blanks. A step's blanks are filled from remembered worked examples (src/memory.js), never from an answer.
const S = (id, name, text, makes, blanks, needs) => ({ id, name, text, makes, blanks, needs, triggers: [], shown: [] });
const f = ['copy', 'fact'], w = ['whole', 'fact'];
export const STEPS = [
  S('suppose', 'Suppose it', 'Suppose [claim].', 'note', { claim: ['open'] }, ['fact']),
  S('clash', 'Find the clash', '[X] can\'t be in [place] and in [other place], so it is not true that [claim].', 'fact', { X: f, place: f, 'other place': f, claim: ['whole', 'note'] }, ['note', 'fact']),
  S('test', 'Test the claim', '[claim] would mean that [X] is [trait], and it is not, so it is not true that [claim].', 'fact', { claim: f, X: f, trait: f }, ['fact', 'fact']),
  S('counter', 'Prove it wrong', '[X] is a [kind] and is not [trait], so [who] is wrong.', 'fact', { X: f, kind: f, trait: f, who: f }, ['fact', 'fact', 'fact']),
  S('apart', 'Tell them apart', '[X] is [trait] and [Y] is not, so [X] is not [Y].', 'fact', { X: f, trait: f, Y: f }, ['fact', 'fact']),
  S('both', 'More than one explanation', '[X] is not [trait], so that is not why [result], but [cause] would be.', 'fact', { X: f, trait: f, result: w, cause: f }, ['fact', 'fact', 'fact']),
  S('first', 'Start where you can', 'Nothing else is needed for [thing], so start at [place].', 'fact', { thing: ['copy', 'goal'], place: f }, ['goal', 'fact']),
  S('settled', 'Nothing left', 'Nothing left in the story changes [claim].', 'note', { claim: w }, ['question']),
  S('choice', 'Still a choice', '[claim] still leaves more than one, so rule another out.', 'note', { claim: w }, ['question'])
];
/* What a finished sentence says that is new, as in src/memory.js. */
export const CLAIMS = { suppose: '[claim]', clash: 'it is not true that [claim]', test: 'it is not true that [claim]', counter: '[who] is wrong', apart: '[X] is not [Y]', both: '[cause]', first: 'start at [place]' };
export const HABITS = {
  suppose: { who: 'Zeno and Euclid', says: 'Suppose it, and look for a clash', steps: ['suppose', 'clash'] },
  test: { who: 'Socrates', says: 'What else would be true?', steps: ['test'] },
  counter: { who: 'Popper', says: 'One case can prove a rule wrong', steps: ['counter'] },
  apart: { who: 'Leibniz', says: 'What differs is not the same', steps: ['apart'] },
  both: { who: 'Epicurus', says: 'Keep every explanation until one is ruled out', steps: ['both'] },
  first: { who: 'Aristotle', says: 'Work back from the goal', steps: ['first', '+goal', '+need'] },          // + a step the map has already, which gets worked examples for the first time
  settled: { who: 'Descartes', says: 'Check that nothing was left out', steps: ['settled'] },
  choice: { who: 'Pyrrho', says: 'Hold back while there is still a choice', steps: ['choice'] }
};
