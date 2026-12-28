/* ===== Numbers and exact sums =====
   With SET.sums 'exact' the page works out every total. The LLM, the memory and the table only say which numbers go in.
   Whole numbers of any size are read, as digits or as words. A sum without two numbers, or that ends below zero, has no
   total, and its step is dropped. Written here because the libraries that read numbers in words also guess at vague
   ones, and here a number that isn't plain must stay unread. */
const SUMS = { adds: ['number', 'more', 1n], takes: ['number', 'less', -1n] }; // step -> its two numbers, plus or minus
const sumOf = t => (SET.sums === 'exact' ? SUMS[t.base ?? t.id] : undefined);
const ONES =
  'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(
    ' '
  );
const TENS = 'twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
const SCALES = ['thousand', 'million', 'billion', 'trillion'].map((w, i) => [w, 1000n ** BigInt(i + 1)]);
const SCALE = new Map(SCALES);
const IN_DIGITS = /^(?:\d+|\d{1,3}(?:,\d{3})+)$/;
const NOT_WHOLE = new Set(['point', 'percent', 'half', 'third', 'quarter', 'dozen']); // "two and a half" is no whole number
/* One word of a number: what it does to the part below a thousand (now), or null if it can't go there. */
function joinWord(w, now) {
  const one = ONES.indexOf(w);
  const ten = TENS.indexOf(w);
  if (one >= 0) {
    const free = now === null || (now > 0 && now % 100 === 0) || (one > 0 && one < 10 && now >= 20 && now % 10 === 0);
    return free ? (now ?? 0) + one : null;
  }
  if (ten >= 0) return now === null || (now > 0 && now % 100 === 0) ? (now ?? 0) + 10 * (ten + 2) : null;
  if (w === 'hundred') return now === null ? 100 : now > 0 && now < 100 ? now * 100 : null;
  return null;
}
/* The number that starts at word i: how many words it takes, and its value. Null if none does. */
function numberAt(words, i) {
  if (IN_DIGITS.test(words[i]))
    return SCALE.has(words[i + 1])
      ? { size: 2, n: BigInt(words[i].replaceAll(',', '')) * SCALE.get(words[i + 1]), digits: true }
      : { size: 1, n: BigInt(words[i].replaceAll(',', '')), digits: true };
  let total = 0n;
  let now = null;
  let last = null; // the scale before, because scales only go down
  let size = 0;
  for (let k = i; k < words.length; k++) {
    let w = words[k];
    if (w === 'and' && size && /^(?:hundred|thousand|million|billion|trillion)$/.test(words[k - 1]))
      w = words[++k] ?? '';
    const parts = w.split('-');
    let here = now;
    if (SCALE.has(w)) {
      if ((last !== null && (now === null || SCALE.get(w) >= last)) || now === 0) break;
      last = SCALE.get(w);
      total += BigInt(now ?? 1) * last;
      now = null;
    } else {
      for (const p of parts) if ((here = joinWord(p, here)) === null) break;
      if (here === null) break;
      now = here;
    }
    size = k - i + 1;
  }
  return size ? { size, n: total + BigInt(now ?? 0), digits: false } : null;
}
/* Every whole number in a text, in order: { words, n, digits }. */
function numbersIn(text) {
  const words = lower(text)
    .split(/\s+/)
    .map(w => w.replace(/[.?!,:;]+$/, ''));
  const out = [];
  for (let i = 0; i < words.length;) {
    const found = numberAt(words, i);
    if (!found) {
      i++;
      continue;
    }
    const end = i + found.size;
    const after = words.slice(end, end + 3);
    const part = NOT_WHOLE.has(after[0]) || (after[0] === 'and' && /^an?$/.test(after[1]) && NOT_WHOLE.has(after[2]));
    if (!part) out.push({ words: words.slice(i, end).join(' '), n: found.n, digits: found.digits });
    i = end;
  }
  return out;
}
/* The one number these words hold, or null if they hold none or several. */
const numberOf = words => {
  const all = numbersIn(words);
  return all.length === 1 ? all[0] : null;
};
const isNumber = words => numberOf(words)?.words === lower(words);
function belowThousand(n) {
  const out = n >= 100 ? [ONES[Math.floor(n / 100)], 'hundred'] : [];
  const rest = n % 100;
  if (rest >= 20) out.push(TENS[Math.floor(rest / 10) - 2] + (rest % 10 ? '-' + ONES[rest % 10] : ''));
  else if (rest || !n) out.push(ONES[rest]);
  return out;
}
/* A number written the way the story writes them. Past the trillions it is always digits. */
function written(n, digits, commas) {
  if (digits || n >= 1000n * SCALES.at(-1)[1]) return commas ? String(n).replace(/\B(?=(\d{3})+$)/g, ',') : String(n);
  const out = [];
  let left = n;
  for (const [w, size] of [...SCALES].reverse())
    if (left >= size) {
      out.push(...belowThousand(Number(left / size)), w);
      left %= size;
    }
  if (left || !out.length) out.push(...belowThousand(Number(left)));
  return out.join(' ');
}
/* What is left of a filled step once every number is checked. by: the words in each blank. A sum gets its total. A
   joined fact may not bring in a number that neither of its two facts has. Null if the step can't stand. */
function exactly(id, by) {
  if (SET.sums !== 'exact') return by;
  if (id === 'follows') {
    const known = new Set([by['fact 1'], by['fact 2']].flatMap(s => numbersIn(s ?? '').map(x => x.n)));
    return numbersIn(by['new fact'] ?? '').every(x => known.has(x.n)) ? by : null;
  }
  if (!SUMS[id]) return by;
  const [first, second, sign] = SUMS[id];
  const [a, b] = [first, second].map(k => numberOf(by[k] ?? ''));
  if (!a || !b) return null;
  const n = a.n + sign * b.n;
  if (n < 0n) return null;
  const total = written(n, a.digits || b.digits, /,/.test(a.words + b.words));
  return by.total === total ? by : { ...by, total };
}
/* The same for the fillers of a line. */
function exactFillers(id, fillers) {
  const was = Object.fromEntries(fillers.map(f => [f.blank, f.words]));
  const by = exactly(id, was);
  if (!by || by === was) return by && fillers;
  const total = { blank: 'total', words: by.total, line: null };
  return [...fillers.filter(f => f.blank !== 'total'), total];
}
/* A line of the puzzle table, where a made-up slip may have changed a number. Later lines copy the total as it now
   reads, so the line says how to swap the table's total for the new one. */
function exactLine(t, r) {
  if (!r || !sumOf(t)) return r;
  const fillers = exactFillers(r.base, r.fillers);
  if (!fillers) return null;
  const total = fillers.find(f => f.blank === 'total').words;
  const swaps = r.swaps.filter(s => !s.some(isNumber));
  if (total !== r.meant) swaps.unshift([r.meant, total]);
  return { ...r, fillers, swaps, sentence: wording(t, fillers) };
}
