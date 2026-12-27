# A small world in words: rules, written before the first score

Can a map practise on something more general than puzzles? A small world has rooms, things and people who walk, carry, put down and give. A sense turns what happens into plain sentences, the map answers a question about something it was not told, and then it looks. The world's own state is the right answer, so nobody writes puzzles or answers. A lab trial only, with no language model.

**The way in for every sense** is `senses.mjs`. A sense gets a happening and gives back one sentence, whether it is an event or a state, and how sure it is. A gate decides what gets through and keeps the rest in a list. The world's first sense is sight. A sense for sound or pictures would need only its own `notice`. The engine does not use "how sure" yet, and the gate only holds back a state said twice.

**What the map practises.** Of the kinds of question a scene allows, it more often gets those it half knows. The map reads an answer only after its thought has ended.

**Kept out.** Practice never asks for "it goes where they go" (or "it stays where it was left") joined with "one place is in another", and no scene in practice has people walking into a place that is inside another. Mixes in the pack's held-back puzzles need that: mixCarry. mixLiar needs a liar or a ruled-out place joined with places, which the world doesn't ask for either.

**Sides,** the same number of thoughts for each, all worked examples to start (`starter: 'all'`), blanks from memory:

- *puzzles only*
- *more puzzles, one in four*: new puzzles from the pack's script, of the kinds the world has too. This shows whether plain extra practice at those kinds is enough.
- *world, one in four*, *world, half*: from round 5 on
- *world only*: no puzzles at all
- *world, one in four, nothing kept out*: shows what the real thing could do. It practises the scored kind of mix, so it can't make a yes.

**What counts.** 24 maps a side, 16 rounds, held-back puzzles from a random seed no trial used (7731).

- *As good as puzzles*: a side with the world is not more than 2 points below puzzles only on new stories and on new wording. For *world only* this is the test in the plan.
- *Better than puzzles*: as above, and it beats both puzzles only and more puzzles by more than the 95% margin on the mean of new wording and the two mixes.
- *No* otherwise.

Kinds like the world's and unlike them are also shown apart, and so are scores in the world itself.

# Results

**By the rules: no, but close.** 24 maps a side, 16 rounds, about 4 minutes on four cores (`node trial.mjs 24 16 5200 7731`, `results/trial-5200.json`). Right answers in %, with the change against puzzles only:

| | New stories | New wording | mixCarry | In the world | In the world, kept-out kinds |
|---|---|---|---|---|---|
| Puzzles only | 84.6 | 38.4 | 8.3 | 51.0 | 44.9 |
| More puzzles, one in four | 86.0 (+1.4 ±2.4) | 39.8 (+1.4 ±2.1) | 3.1 (-5.2 ±8.3) | 50.3 (-0.6 ±4.1) | 47.1 (+2.2 ±8.6) |
| World, one in four | 81.9 (-2.7 ±2.7) | 43.8 (+5.4 ±2.4) | 15.1 (+6.8 ±15.7) | 83.5 (+32.5 ±6.0) | 46.6 (+1.7 ±9.9) |
| World, half | 79.6 (-5.0 ±2.3) | 45.1 (+6.7 ±2.5) | 13.0 (+4.7 ±17.4) | 85.9 (+34.9 ±5.5) | 36.1 (-8.8 ±10.3) |
| World only | 38.2 (-46.4 ±2.9) | 30.2 (-8.2 ±3.2) | 13.5 (+5.2 ±14.4) | 85.5 (+34.5 ±5.7) | 59.0 (+14.1 ±10.2) |
| World, one in four, nothing kept out | 81.0 (-3.6 ±2.4) | 42.1 (+3.7 ±2.8) | 91.7 (+83.3 ±15.2) | 82.8 (+31.8 ±4.9) | 69.6 (+24.7 ±10.5) |

mixLiar and mixGift stay at 0 on every side. Practised puzzles: 91.6 for puzzles only, 1 to 2 lower with some world, 41.0 with the world only.

- **The world can't replace puzzles.** It has no liars, rules, comparisons or counting, and a map that never met those fails them.
- **As one thought in four it is a trade.** It gains 5 points on new wording, 4 ±2.6 more than extra puzzles do, and loses about 3 on new stories. The rule allowed a loss of 2.
- **Puzzles don't prepare a map for a world where several things go on.** A map trained on puzzles finds a carried thing in 33% of scenes. With one thought in four from the world it is 90%. That is the clearest gain, and it is on scenes of the kind it practised.
- **What was kept out stayed hard.** As with made-up puzzles (`../self-improving/dream.md`), practice at some joins does not teach others, except perhaps in the world only (+14 ±10 on kept-out kinds in the world). With nothing kept out, mixCarry is learned from the world alone.
- **One kind wasted practice.** "The thing goes where its new owner goes" took nearly a quarter of the thoughts in the world and reached 33%, because no lesson for it exists. Looking says the map is wrong, but not which lesson it lacks.

**Not tried:** a language model that writes the missing lesson when the world shows the map is wrong, richer worlds, sentences that arrive while the map thinks, senses that are sometimes wrong, the page.

A first run on 4 maps with another set of scored puzzles (6621) was made to check the scripts. The rules and sides were not changed after it. `node check.mjs` checks that the world's answers are true, that practice holds nothing kept out, and that the map thinks without seeing the answer.
