# A map that makes up its own practice: rules, written before the first score

The idea is from DreamCoder (Ellis and others, 2020), where half the practice is made-up problems. Kiva said go on 27 December 2026. A lab trial only.

**A dream** joins two puzzles the map got right by itself. One right thought ended in a fact ("the ring is in the barn"). In the other puzzle, a story line the answer rested on says something of the same shape ("the jar is in the cupboard"). That line is taken out, the story lines behind the first fact go in its place, and the names are made to match. The question and answer are the second puzzle's, so the answer is known. Only practice puzzles are used, never held-back ones. While building it, before any score, two things were ruled out because they made untrue dreams: joining a search for a cause with a chain of effects, and building on a fact with a word no story line has.

**The guard.** Two kinds of mix can be solved with the lessons a map has: mixCarry (carries, then follows) and mixLiar (ruleout, then follows). The third, mixGift, can't be, because a lesson is missing, so it is shown but can't count. Each map is raised twice: once with dreams that never put carries (or stays, its twin for things put down) and follows in one story, scored on mixCarry, and once with dreams that never put ruleout, liar or trust and follows in one, scored on mixLiar.

**Sides,** all with every worked example to start (`starter: 'all'`), blanks filled from memory, no LLM, and the same number of thoughts:

- *practice only*
- *retold*: half the thoughts after round 4 are practice puzzles with other names. This shows whether plain variety is enough.
- *dreams, scored mix kept out*: the same, with dreams.
- *dreams, anything goes*: may make up the scored kind of mix itself. It shows what the real thing could do, but is no proof of handling the unknown, so it can't make a yes.

**What counts.** Right answers on the mix that was kept out (mean of mixCarry and mixLiar), from the pack's script with a random seed no trial used (6621), 24 maps, 16 rounds.

- *Yes* if dreams with the scored mix kept out beat both practice only and retold by more than the 95% margin, and practised puzzles, new stories and new wordings don't fall by more than 2 points each.
- *No* otherwise.

Also reported: how many dreams have a wrong answer, by a checker that works out the answer from the story in its own way.

Built and checked on map 9, which is not scored. The checker agreed with every practice puzzle it could read.

# Results

**By the rules: no.** 24 maps a side, 16 rounds, no LLM (`node dream.mjs 24 16`, `results/dream.json`). Right answers in %, with the change against practice only:

| | Kept-out mix | Practised | New stories | New wording |
|---|---|---|---|---|
| Practice only | 1.0 | 92.0 | 84.2 | 39.9 |
| Retold | the same | the same | the same | the same |
| Dreams, scored mix kept out | 0.8 (-0.3 ±1.9) | 91.5 (-0.5 ±0.9) | 82.7 (-1.5 ±1.9) | 42.5 (+2.6 ±1.7) |
| Dreams, anything goes | 96.6 (+95.6 ±5.3) | 90.5 (-1.5 ±1.4) | 81.7 (-2.6 ±3.0) | 42.9 (+3.0 ±2.3) |

- **Dreaming of some mixes does not teach other mixes.** A map only gets better at the joins it dreamed of.
- **But it can teach itself a join nobody gave it.** With nothing kept out, it dreams up mixCarry and mixLiar from ordinary practice puzzles and goes from almost none right to almost all, on puzzles it never saw. That is practice at the very thing scored, so by the rules it is no yes. The scored puzzles themselves were never used. The joining rule was written by someone who knew which mixes there are, though it names none.
- **The retold side tested nothing.** Other names change nothing at all, to the digit, because the map already ignores names. So there was no real control for plain variety.
- **mixGift stays at 0:** no lesson says that a thing goes where its new owner goes. Dreams join lessons, they don't add any.

**Asked afterwards, on other maps and other puzzles** (`node dream.mjs 16 14 4300 6622 later`, `results/dream-later.json`, 16 maps a side, a stand-in LLM asked when stuck and wrong 30% of the time):

| | Kept-out mix | Practised | New stories | New wording |
|---|---|---|---|---|
| Practice only | 3.5 | 93.0 | 86.5 | 43.8 |
| Half the thoughts dreams | 100 | 88.1 (-4.8 ±1.7) | 79.4 (-7.1 ±2.4) | 42.2 (-1.6 ±3.5) |
| One in four | 99.6 (+96.1 ±6.1) | 91.5 (-1.4 ±1.7) | 84.7 (-1.8 ±3.2) | 44.6 (+0.8 ±2.4) |

Half is too much, one in four keeps the gain at little or no cost. LLM questions stay about level (134, 144, 134 a map).

**Were the dreams true?** The checker disagreed with about 1 in 100 and could not read another 1 to 2 in 100. The ones looked at had the right answer, but the story left out that a second speaker tells the truth, and the checker does not read "says it is not in".

**Not tried:** a real model, the page, kinds of mix nobody has thought of.
