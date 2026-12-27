# Big start and small start working together: rules, written before the first score

Kiva's idea: a way for the big start and the small start to work together, so that the map learns but isn't stuck in human ways of thinking, while everything stays readable. A lab trial only.

**The pair.** One map starts with every worked example (big), one with only the easy ones (small). They practise apart for the first half. After that, a map that gets a puzzle wrong twice running looks at how the other one does it. If the other is right, and its thought rests on what the question names, the map takes over its sentences as lessons on trial and its steps as if it had taken them. Everything taken over is an ordinary sentence with blanks, so it stays readable.

**One answer.** Both think. If only one has an answer, that one counts. If they differ, the one that rests on what the question names, and else the big one. Nobody tells them which is right.

**Fair.** Every side gets the same number of thoughts, and looking at the other's way counts as one. Same practice puzzles, same order for the first map. Scored alone, without a model, on held-back puzzles from a new random seed (6612) that no earlier trial used.

**What counts.** Never-practised puzzles right, the pair against one big map.

- *Yes* if the pair is ahead by more than the 95% margin over 16 maps, and also ahead of two big maps doing the same by more than the margin. Otherwise two heads help, not the small start.
- *No* if it is level or behind.
- "Apart" shows how much is just having two answers. "Human lessons fade" drops lessons written by us that never led to a right answer. It is looked at, but can't turn a no into a yes.

**Known limit.** The stand-in LLM writes from our own tables, with 30% wrong. So a small start taught by it learns our ways too. Only a real model can bring in something of its own, and a yes or a promising result must be checked with one.

# Results

**By the rules: no.** Stand-in LLM, 16 maps a side, 12 rounds of thinking in all (`results/pair.json`). Never practised, in %:

| | All | New stories | New wording | Mixes |
|---|---|---|---|---|
| One big | 54.0 | 89.1 | 42.4 | 3.1 |
| One small | 28.2 | 39.7 | 28.0 | 3.9 |
| Big and small, swapping | 55.1 (+1.1 ±1.9) | 84.9 | 44.6 | 13.5 |
| Big and big, swapping | 57.3 (+3.3 ±1.8) | 90.9 | 44.7 | 12.0 |
| Big and small, apart | 54.7 (+0.7 ±2.4) | 82.8 | 46.8 | 10.9 |
| Swapping, human lessons fade | 56.4 (+2.4 ±2.4) | 83.8 | 50.8 | 9.1 |

The small one gains from the big one (40% after swapping, 24% apart), but the big one gains little back, and the small one asks the model seven times as much in all (885 against 126 calls). One of the two is right on 66%, so choosing between them is a limit too.

**What did help: lessons written by us that never led to a right answer step aside.** This was asked after the first scores, so it was tried on other maps and another new set of puzzles (seed 6613), without a pair.

- Stand-in, 16 maps (`results/pair-fade.json`): never practised 49.1 to 55.4% (+6.3 ±2.0), new wording 33.1 to 48.1% (+15.0 ±2.8), practised level.
- Real Qwen3 1.7B, 4 maps (`node pair-real.mjs <folder> 'one big, human lessons fade' 3100 4 12`, `results/pair-real.json`): never practised 43 to 54%, better on each map (by 16, 5, 9 and 11 points). About 92 patterns are left of about 439.
- The catch (`fade-kinds.mjs`, stand-in, 16 maps, four kinds never practised): on those kinds a map that threw the lessons away fell from 18.0 to 7.4%. If they are set aside and come back only when the map found no answer without them, it gets 18.9% there and keeps the gain on the kinds it practised (73.2 against 64.8%). If they come back whenever one step has nothing to say, the gain is gone. The real model's turn is below.

Why it helps is a guess: a lesson that fits but leads nowhere lets the map take a step it should not take, such as answering too early.

**What the small start learns from the real model** (one pair, 8 rounds, so its scores can't be compared with the ones above): 117 lessons, 30 trusted, 10 of those not among ours. The most used is sound and we never wrote it: from "A is B than C" and "D is B than A" it follows that D is B than C. Several others are only right by luck, such as "A had B before C, so the answer is A".

**In the engine: `SET.idle` 'aside', off to start.** Once the map has had 6 thoughts (`SET.idleAfter`) for each puzzle it practised, our own lessons that never led to a right answer step aside. A thought that finds no answer without them starts again with all of them, and one that then helps is back in use. Nothing is thrown away, and with the switch off again every lesson is in use. `test/lifeline.mjs` checks it.

- Stand-in, 16 maps, four kinds never practised (`node fade-kinds.mjs 16 12`): new puzzles of practised kinds 64.8 to 72.7% (+8.0 ±2.5), never practised kinds 18.0 to 18.8% (+0.8 ±1.9). Also bringing them back whenever a question has a new shape was tried in the engine and dropped: 63.5 and 15.8%.
- Real Qwen3 1.7B, 4 maps (`node aside-real.mjs <folder> 4100 4 12`, `results/aside-real.json`): new puzzles of practised kinds 60 to 72%, better on each map (by 14, 10, 13 and 8 points). Practised puzzles 94 to 95%. Requests to the model 131 to 99 a map. About 366 of 434 lessons are aside.
- What it does not do: help with kinds never practised. There the real model's maps got 14.8% with every lesson kept and 12.5% with the switch, one puzzle of 32 fewer on three maps and level on the fourth. Bringing lessons back keeps most of what they were worth there. It adds nothing.
