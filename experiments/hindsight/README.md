# Trial: learning from mistakes, also when the outcome comes later

Asked for by Kiva on 28 December 2026. Lab only: nothing here is in the page or in `src/`. When an answer turns out wrong and the right one is known, can a map find out which step went wrong, and learn from the mended thought? And does that still work when the outcome arrives long after the question?

## Rules, written before the scored runs

Built and tried on maps 1 to 8 and puzzle seeds 8001 and later. Nothing below is scored on those. What was seen there: with every lesson in its memory a map could mend about nine in ten of its wrong thoughts by changing one step, and learning from that lifted practice above the level where it had gone flat.

**Looking back** (`look-back.mjs`). The wrong thought is taken back to one of its steps, another step the map could have taken is put there, and the map thinks on alone. A mended thought counts only if it ends right and rests on everything the question names. The shortest one is learned from, like any right thought.

**First check, who finds the wrong step** (`who-finds-it.mjs`, `who-fills-it.mjs`). Real Qwen3 1.7B and 4B see the story, the wrong thought and the right answer, name the step that went wrong, then pick what should have stood there. Against luck, and against trying every single change. Maps 11 to 16, up to 20 wrong thoughts each. With the small start, only wrong thoughts the map can't mend by itself count, and the LLM also writes the missing step.

**Does it teach?** (`trial.mjs practice`) Stand-in LLM, wrong 30% of the time, 24 maps a side with the same map numbers, 8 rounds, no thinking lessons, big start; scored without an LLM on puzzles never practised from seeds no trial used (8101, 8102). *Yes* if "looks back by itself" beats both "today" and "thinks once more" on never-practised puzzles by more than the 95% margin over maps. The fix that is first tried on other puzzles is better only if it beats the plain one by more than its margin. The small start is run too, and shows the direction only.

**Later outcomes** (`trial.mjs later`). After 5 rounds of practice each map answers 384 real questions it never saw, from seeds 8111 to 8113, and is told nothing at the time. Outcomes arrive at once or 50 questions later, as right or wrong only, or as the right answer. Some never arrive, some are false. Scored on other puzzles (8101, 8102). *Hindsight works* if "the answer, 50 later" beats "learns nothing" by more than the margin. *Looking back adds something* if it also beats the same without the look back.

**Seeing how it was** (`trial.mjs world`). One thought in four is a question about a scene in the small world, and the map sees how it really was 50 thoughts later. Same comparison, 24 maps, 8 rounds.

Then the big start again with the real 1.7B filling blanks, on fewer maps. That shows the direction.

Added after the stand-in runs and before the real one: with the real 1.7B only the later outcomes are repeated (learns nothing; right or wrong, 50 later; the answer, 50 later), on maps 201 to 206 and new puzzle seeds (8201, 8202, real questions 8211 to 8213), because practice alone gave no gain.

## Results

**In short: hindsight works, and the map can do the looking back itself.** The LLM is hardly needed to find the mistake. During practice on puzzles it already knows, looking back only makes a map learn faster. On real questions whose outcome comes later it adds a lot.

### First check: who finds the wrong step

108 wrong thoughts of six maps with the big start, mended by changing one step:

| Who picks the change | Mended |
| --- | --- |
| Qwen3 1.7B | 41% |
| Qwen3 4B | 40% |
| Luck | 33% |
| Every single change tried, no LLM | 89% |

- The lead of the LLMs over luck is inside the margin (about ±9 points). The step they blame is one where a change helps in 63% (1.7B) and 56% (4B), luck 58%.
- Trying everything costs no LLM request, only a few milliseconds of thinking for each change, about 25 changes for each wrong thought.
- Of 133 thoughts mended this way, 5 held a false claim (`node sound.mjs 6 11`), so a right end by wrong reasoning is rare here.

With the small start, where lessons are missing, a map can mend few wrong thoughts by itself. On 45 it couldn't mend, one missing step written by the LLM mended:

| | 1.7B | 4B |
| --- | --- | --- |
| LLM names it, told the answer | 11% | 7% |
| LLM names it, not told | 2% | 4% |
| Luck names it, told the answer | 2% | 4% |
| Luck names it, not told | 2% | 2% |

Three maps only. One step written without a mistake would mend 20%, so most of these thoughts lack more than one.

### Practice: faster, but no gain overall

24 maps a side, 8 rounds, stand-in LLM (`results/practice-all-101.json`). Right in %, with the change against today:

| | Practised | Never practised | New stories | New wording | Mixes | LLM requests |
| --- | --- | --- | --- | --- | --- | --- |
| Today | 89.0 | 54.6 | 81.5 | 47.2 | 12.0 | 113 |
| Thinks once more | 92.0 | 54.7 (+0.2 ±2.0) | 86.1 (+4.6 ±3.1) | 46.5 | 4.4 (-7.6 ±6.3) | 177 |
| One change, by luck | 91.1 | 54.1 (-0.4 ±2.3) | 85.5 (+4.0 ±3.0) | 46.2 | 3.4 (-8.6 ±7.0) | 79 |
| Looks back by itself | 91.8 | 54.3 (-0.2 ±1.8) | 87.0 (+5.4 ±3.2) | 46.7 | 0.0 (-12.0 ±6.0) | 30 |
| Looks back, fix tried on others | 92.6 | 54.3 (-0.3 ±1.9) | 87.3 (+5.7 ±2.9) | 46.1 | 0.4 (-11.5 ±5.9) | 45 |

- **By the rules: no.** Never-practised puzzles don't gain, because what new stories win, mixes lose. A likely reason, not tested: practice puzzles need short ways of thinking, and the better a map learns those, the less it goes on long enough for a mix. Every side with extra learning loses there.
- It does learn faster: first answers right in round 2 are 86% against 75%, in round 8 93% against 88%, with about a quarter of the LLM requests.
- Keeping a fix only if it also helps other puzzles is no better than keeping every mended thought.
- Small start, 6 rounds: never practised +1.7 ±1.6 by itself, +5.4 ±2.8 if the stand-in also writes one missing step.

### Later outcomes: yes

24 maps a side, 384 real questions after practice, stand-in LLM (`results/later-all-101.json`):

| | Never practised | New stories | New wording | Mixes |
| --- | --- | --- | --- | --- |
| Learns nothing | 54.4 | 78.0 | 48.6 | 16.0 |
| Right or wrong, at once | 74.5 (+20.1 ±2.0) | 82.0 | 70.8 | 66.7 |
| Right or wrong, 50 later | 72.7 (+18.2 ±1.9) | 79.9 | 68.6 | 66.0 |
| The answer, at once, looks back | 78.5 (+24.0 ±2.3) | 87.2 | 75.2 | 66.7 |
| The answer, 50 later, looks back | 78.4 (+23.9 ±2.2) | 86.9 | 75.3 | 66.7 |
| The same, 1 in 4 ever arrives | 72.3 (+17.9 ±2.0) | 82.5 | 65.1 | 65.7 |
| The same, 1 in 5 is false | 71.2 (+16.7 ±2.7) | 77.9 | 67.2 | 65.3 |

- Waiting costs nothing: 50 later against at once -0.1 ±1.1.
- Looking back adds 5.7 ±1.9 points to only learning whether it was right.
- False outcomes hurt: puzzles it had practised fall by 5.2 ±2.2, and new stories no longer gain.
- **It has to meet the kind of question.** With the mixes taken out of the real questions (added after the scores), mixes fall to 2.3%, while new stories and wording gain as before. So hindsight teaches what it meets. It does not make a map better at joining things it never saw joined.

**The real Qwen3 1.7B says the same**, 6 maps (`results/real.jsonl`):

| | Never practised | New stories | New wording | Mixes | Practised | LLM requests on the real questions |
| --- | --- | --- | --- | --- | --- | --- |
| Learns nothing | 56.4 | 82.9 | 47.9 | 17.4 | 85.8 | 50 |
| Right or wrong, 50 later | 71.4 (+15.0 ±3.7) | 80.9 | 63.9 | 66.7 | 82.2 | 84 |
| The answer, 50 later, looks back | 78.5 (+22.1 ±3.4) | 88.6 | 73.9 | 66.7 | 88.8 | 60 |

### Seeing how it was

One thought in four about a scene, seen 50 thoughts later, 24 maps a side: never practised 54.6 to 57.8 (+3.3 ±1.9) when it learns right or wrong, 58.6 (+4.1 ±2.0) when it also looks back. In the world itself 54.0, 79.6 and 83.4. Looking back adds 3.8 ±2.8 in the world and nothing certain on puzzles.

## Limits

- The "real questions" are new puzzles from the same makers as the scored ones, with the same kinds and wordings, not questions of a person.
- The outcomes were handed over. Reading an outcome out of a later line of a story was not tried, and in the world a look gives it.
- A verdict of "wrong" without the right answer was only used as blame. Looking back needs the right answer.
- A false outcome was always another thing from the story, and the map did not doubt it.
- Two steps changed at once were not tried, nor thinking lessons, hormones or Coach.

The numbers are from the engine of version 2.17. Run: `node trial.mjs practice 24 8 101 8101`, `node trial.mjs later 24 5 101 8101`, `node trial.mjs world 24 8 101 8101`. The real runs need a folder with `node-llama-cpp` and `gguf/<model>.gguf`.
