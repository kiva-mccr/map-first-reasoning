// How the LLM is asked. Two ways to write facts: short sentences of its own, or a fixed form with set words, which is what a map could use.
export const WORDS = ['is', 'is not', 'has', 'is in', 'goes to', 'leaves', 'gets', 'gives', 'loses', 'puts', 'makes', 'sees', 'finds', 'eats', 'buys', 'wants', 'likes', 'dislikes', 'feels', 'thinks', 'says', 'asks', 'helps', 'plays', 'uses', 'meets', 'does', 'does not'];
export const LINKS = ['to', 'from', 'in', 'on', 'with', 'for', 'because', 'when', 'before', 'after'];
const quoted = list => list.map(w => JSON.stringify(w)).join(' | ');
// The LLM must be free to stop right after a word: when every line had to end in a new line first, it was forced to write on, and wrote nonsense.
export const FORM = `root ::= line ("\\n" line)*
line ::= part " | " word " | " part (" | " link " " part)?
word ::= ${quoted(WORDS)}
link ::= ${quoted(LINKS)}
part ::= [A-Za-z0-9] [A-Za-z0-9 ',$:-]{0,70}`;

// The same split into parts, with the LLM's own verb.
export const FREE = FORM.replace(/word ::=.*/, `word ::= [a-z] [a-z' ]{0,30}`);

const story = `Nina and her brother Omar walked to the lake on Friday. "I forgot my hat," she said. He handed her his red one, since the sun was strong. Later it blew into the water, and a dog fetched it.`;
const plain = `Nina is the sister of Omar.
Nina and Omar walked to the lake on Friday.
Nina forgot Nina's hat.
Omar gave Nina a red hat.
Omar gave the hat because the sun was strong.
The red hat blew into the water.
A dog fetched the red hat from the water.`;
const set = `Nina | is | sister of Omar
Nina | goes to | lake | on Friday
Omar | goes to | lake | with Nina
Nina | does not | have her hat
Omar | gives | red hat | to Nina
Omar | gives | red hat | because the sun was strong
red hat | is in | water
dog | gets | red hat | from the water`;
const rules = `- One small fact on each line, in the order of the story.
- Always write the name or the thing. Never write he, she, it, they or I.
- Keep who, what, where, when, how many and why.
- Write only what the story says. Do not leave anything out.`;
export const read = {
  plain: () => [{ role: 'system', content: `You turn a story into a list of simple facts.\n${rules}\n- Write short full sentences.` }, { role: 'user', content: story }, { role: 'assistant', content: plain }],
  set: () => [{ role: 'system', content: `You turn a story into a list of simple facts.\n${rules}\n- Write each fact as: who | word | what. You may add: | to, from, in, on, with, for, because, when, before or after something.\n- The word is one of: ${WORDS.join(', ')}.` }, { role: 'user', content: story }, { role: 'assistant', content: set }],
};
const letters = 'ABCD', shown = q => `${q.ask}\n${q.choices.map((c, i) => `${letters[i]}. ${c}`).join('\n')}`;
export const answer = (kind, text, q) => [
  { role: 'system', content: kind === 'nothing' ? 'Answer the question about a story you have not seen. Reply with the letter of the most likely choice.' : `Answer the question about this story. Reply with the letter of the best choice.\n\n${kind === 'story' ? 'The story' : 'What is known, in order'}:\n${text}` },
  { role: 'user', content: shown(q) }];

// Second step of the fixed form: one plain fact at a time.
const pairs = [['Omar gave Nina a red hat.', 'Omar | gives | red hat | to Nina'], ['Nina and Omar walked to the lake on Friday.', 'Nina | goes to | lake | on Friday\nOmar | goes to | lake | on Friday'], ["Nina forgot Nina's hat.", 'Nina | does not | bring her hat'], ['Omar stayed home because he was sick.', 'Omar | is in | home | because he was sick'], ['The old dog was brown and very big.', 'old dog | is | brown\nold dog | is | very big'], ['Three boys climbed the tree.', 'three boys | does | climb the tree']];
const freePairs = [['Omar gave Nina a red hat.', 'Omar | gave | red hat | to Nina'], ['Nina and Omar walked to the lake on Friday.', 'Nina | walked to | lake | on Friday\nOmar | walked to | lake | on Friday'], ["Nina forgot Nina's hat.", 'Nina | forgot | her hat'], ['Omar stayed home because he was sick.', 'Omar | stayed | home | because he was sick'], ['The old dog was brown and very big.', 'old dog | was | brown\nold dog | was | very big'], ['The boys could not climb the tree.', 'boys | could not climb | tree']];
export const fixFree = fact => [{ role: 'system', content: `Rewrite the sentence in this form: who | verb | what. You may add: | to, from, in, on, with, for, because, when, before or after something.\nKeep the verb of the sentence, also not, could or wanted to.\nUse a second line only when the sentence says two things.` }, ...freePairs.flatMap(([u, a]) => [{ role: 'user', content: u }, { role: 'assistant', content: a }]), { role: 'user', content: fact }];
export const fix = fact => [{ role: 'system', content: `Rewrite the sentence in this form: who | word | what. You may add: | to, from, in, on, with, for, because, when, before or after something.\nThe word is one of: ${WORDS.join(', ')}.\nUse a second line only when the sentence says two things.` }, ...pairs.flatMap(([u, a]) => [{ role: 'user', content: u }, { role: 'assistant', content: a }]), { role: 'user', content: fact }];
