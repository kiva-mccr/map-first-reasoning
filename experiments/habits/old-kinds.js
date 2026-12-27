const F_IN = (a, b) => ({ t: 'in', a, b });
for (const k of ['mixCarry', 'mixGift', 'mixLiar']) delete FAMILIES[k];
Object.assign(FAMILIES, {
  mixGiftIn: ['Mix: passed on, carried, then inside', i => {
    const [a, b, c] = pick(PEOPLE, 3), [t] = pick(THINGS, 1), [h, h2] = pick(HUGE, 2), [r, r2] = pick(ROOMS, 2);
    return { facts: pick([[F_IN(h, r), F_IN(h2, r2)], [F_IN(h2, r2), F_IN(h, r)]], 1)[0].concat([{ t: 'gave', a, thing: t, b }, { t: 'went', a: b, b: h }, { t: 'went', a: i % 2 ? a : c, b: h2 }]), at: h, holder: b, answer: r, asks: 'place', about: [t], ways: [`Which room is ${t} in?`], parts: [`who has ${t}`, 'where that is'], mix: true };
  }],
  mixOutIn: ['Mix: ruled out, then inside', i => {
    const [t] = pick(THINGS, 1), b = pick(BIG, 2 + i % 2), r = pick(ROOMS, b.length), facts = [...b.map((x, k) => F_IN(x, r[k])), { t: 'among', a: t, of: pick(b, b.length) }, ...b.slice(1).map(x => ({ t: 'not', a: t, b: x }))];
    return { facts: pick(facts, facts.length), answer: r[0], asks: 'place', about: [t], ways: [`Which room is ${t} in?`], parts: ['what is ruled out', 'where that is'], mix: true };
  }],
  mixTrustIn: ['Mix: an honest word, then inside', i => {
    const [p, q] = pick(PEOPLE, 2), [t] = pick(THINGS, 1), [x, y] = pick(BIG, 2), [r, r2] = pick(ROOMS, 2);
    return { facts: pick([F_IN(x, r), F_IN(y, r2), { t: 'says', a: p, claim: F_IN(t, x) }, { t: 'honest', a: p }, { t: 'says', a: q, claim: F_IN(t, y) }, { t: 'lies', a: q }], 6), liars: [q], answer: r, asks: 'place', about: [t], ways: [`Which room is ${t} in?`], parts: ['who tells the truth', 'where that is'], mix: true };
  }],
  mixDropIn: ['Mix: put down, then inside', i => {
    const [a] = pick(PEOPLE, 1), [t] = pick(THINGS, 1), [h, h2] = pick(HUGE, 2), [r, r2] = pick(ROOMS, 2);
    return { facts: [F_IN(h, r), F_IN(h2, r2), { t: 'got', a, b: t }, { t: 'went', a, b: h }, { t: 'put', a, b: t }, { t: 'went', a, b: h2 }], at: h, answer: r, asks: 'place', about: [t], ways: [`Which room is ${t} in?`], parts: [`where ${a} put it down`, 'where that is'], mix: true };
  }]
});
const where = t => [`If you needed ${t}, which way would you head?`, `Tell me the whereabouts of ${t}?`];
const lift = t => [`I want ${t}, so under what do I look?`, `Which one is covering ${t}?`];
const REPHRASED = {
  nest: w => where(w.about[0]), carry: w => where(w.about[0]), drop: w => where(w.about[0]),
  gifts: w => [`After all that, with whom does ${w.about[0]} stay?`, `Name the current owner of ${w.about[0]}?`], giver: w => [`Before any of this, who owned ${w.about[0]}?`, `From whom did ${w.about[0]} come to begin with?`],
  most: w => { const d = w.facts[0].dim; return [`Name the person nobody is ${d} than?`, `If they lined up by ${DIMS[d][2]}, who would lead?`]; }, least: w => { const d = w.facts[0].dim; return [`Name the person everybody else is ${d} than?`, `If they lined up by ${DIMS[d][2]}, who would be at the back?`]; },
  next: () => ['So what is the outcome?', 'Where does this chain stop?'], cause: () => ['What is at the root of it?', 'Which event got everything going?'],
  cups: w => lift(w.about[0]), liars: w => lift(w.about[0]), kinds: w => [`Name the thing ${w.about[0]} would hide from?`, `What gives ${w.about[0]} a fright?`], count: w => [`Give the total for ${w.about[0]}?`, `After this, what does ${w.about[0]} have altogether?`]
};
