/* ===== Small helpers for text and for remembering what was worked out ===== */
const lower = s => s.toLowerCase();
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const escapeRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/* What store holds for key. It is made the first time and remembered. */
const keep = (store, key, make) => {
  let kept = store.get(key);
  if (kept === undefined && !store.has(key)) store.set(key, (kept = make()));
  return kept;
};
/* The same for text, which nobody lets go of: when there is too much of it, all of it goes, and it is made again. */
const MOST_KEPT = 5000;
const keepText = (store, text, make) => {
  if (store.size >= MOST_KEPT && !store.has(text)) store.clear();
  return keep(store, text, () => make(text));
};
/* A text with blanks, cut into its fixed words and its blanks by turns: "[X] chases [Y]" is "", "X", " chases ", "Y", "". */
const BLANK = /\[([^\]]+)\]/;
const cutTexts = new Map();
const cutUp = text => keepText(cutTexts, text, t => t.split(BLANK));
/* Puts the words of "by", { blank: words }, into the blanks. fillSentence starts with a capital. */
const fillIn = (text, by) => {
  const cut = cutUp(text);
  let out = cut[0];
  for (let i = 1; i < cut.length; i += 2) out += by[cut[i]] + cut[i + 1];
  return out;
};
const fillSentence = (text, by) => cap(fillIn(text, by));
/* All the words of a sentence, in small letters. */
const sentenceWords = new Map();
const wordsOf = sentence => keepText(sentenceWords, sentence, s => lower(s).split(/[^a-z]+/));
