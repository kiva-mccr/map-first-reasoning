# Trial: map first, a model only when stuck, and a map that improves the map

Asked for by Kiva on 26 December 2026. Nothing here is in the page. The scripts read `src/engine.js`, put this trial's parts in, and leave the file alone. Each part has its own switch, and with all of them off the engine does exactly what the page does (`node check.mjs`).

| Switch | What it does |
| --- | --- |
| `fill: 'memory'` | Blanks are filled from remembered worked examples (`memory.js`), not from the puzzle table |
| `how.help` | The map may pick a step its memory can't fill, and a model fills it (`helper.js`) |
| `local` | The hormone rule: local blame plus reach (`hormone.mjs`) |
| `map.fixes` | Sentences of the form "[step] keeps failing when [situation], so [change]" (`fixes.js`) |
| `side` in `improve.mjs` | Who proposes fixes: `random`, `learned` (the improver map) or `self` (it may also change itself) |

## 1. How far without a model

`node coverage.mjs`, `node no-model.mjs 12`. The memory was taught from the practice puzzles. The held-back puzzles come from the pack's script with another random seed (`fresh.mjs`).

| Blanks filled | Right | Wrong | Doesn't know |
| --- | --- | --- | --- |
| New stories | 97% | 1% | 2% |
| New wording | 92% | 0% | 8% |
| Mixes | 91% | 0% | 9% |
| bAbI, sentences written by others | 50% | 0% | 50% |

| Right answers, 12 maps | Practised | New stories | New wording | Mixes | bAbI |
| --- | --- | --- | --- | --- | --- |
| Prepared answers | 88 | 87 | 38 | 31 | 59 |
| Memory | 88 | 85 | 41 | 1 | 0 |
| Prepared answers, hormone rule | 90 | 87 | 64 | 75 | 4 |
| Memory, hormone rule | 86 | 82 | 54 | 55 | 0 |

Margins are 1 to 7 points. The rules for which filling to use first were tuned on practised puzzles, after reading some rows of the pack's own held-back puzzles. The new stories use the same sentence forms as the practice puzzles, so bAbI is the only test on other people's sentences.

## 2. Asking a model only when stuck

`node learn.mjs 8` uses a stand-in model that is wrong at a set rate. `learn-real.mjs` uses a real one. The map thinks alone first. It asks if it has no answer or can't read a line of the story, and in practice also after a wrong answer. A lesson is kept only if the thought ended right, and stays on trial until it has helped on two other puzzles. `node graph.mjs <result> <page>` draws the standard graph.

Same three maps, five rounds, six kinds of puzzle, 48 never practised, hormone rule off, asked the clearer way (`ask: 'better'`, `asking.js`):

| Teacher | Calls, practised | Right, practised | Calls, never practised | Right, never practised | The three maps |
| --- | --- | --- | --- | --- | --- |
| Qwen3 0.6B, round 1 to 5 | 4.8 to 3.6 | 20 to 35% | 5.5 to 4.3 | 19 to 26% | 35, 35, 8 |
| Qwen3 1.7B, round 1 to 5 | 3.5 to 2.1 | 39 to 54% | 3.6 to 2.5 | 32 to 40% | 50, 40, 29 |
| Stand-in, never wrong, round 1 to 4, 8 maps | 3.0 to 0.6 | 41 to 81% | 2.9 to 0.8 | 49 to 66% | |
| Stand-in, wrong half the time, round 1 to 4, 8 maps | 5.4 to 3.5 | 12 to 35% | 5.5 to 3.8 | 16 to 28% | |

The teacher is the main limit, and maps differ a lot from each other, so three maps only show the direction.

**Those real-model numbers are too low.** The trial had a mistake: when the model repeated a line that was already there, that line could still be written down under the next step. It is mended in `engine.mjs`, and the engine never had it. The practised column above also counts puzzles the map got right only after being told its first answer was wrong.

Lifeline in the engine (`src/`), with the real Qwen3 1.7B, three new maps, four rounds, the same six kinds, 48 never practised. Practised counts only answers from before the map was told (`node lifeline-real.mjs`, `results/lifeline-real-q17.json`):

| Round | Calls, practised | Right, practised | Calls, never practised | Right, never practised |
| --- | --- | --- | --- | --- |
| 1 | 3.8 | 38% | 2.9 | 40% |
| 2 | 1.7 | 55% | 1.0 | 63% |
| 3 | 1.0 | 70% | 0.5 | 65% |
| 4 | 0.8 | 79% | 0.6 | 62% |

The three maps ended at 73, 50 and 63% on the never-practised puzzles, and one of them had fallen back from 60%.

Sentences filled right, on 56 new ones the wording of the question was not tuned on (Qwen3.5 2B was only tried on the 56 it was tuned on):

| | Plain question | Clearer question |
| --- | --- | --- |
| Qwen3 0.6B | 25 | 34 |
| Qwen3 1.7B | 40 | 45 |
| Qwen3.5 2B, 4-bit | 33 | 33 |

The first run with the real 0.6B model (`results/learn-q06-701.json`: plain question, hormone rule on, one map, eight rounds) went from 5.7 to 3.2 calls and 3 to 23% right on 30 never-practised puzzles.

## 3. The improver map

`node improve.mjs 6 8 30`: 48 maps, 30 tries each. Each map practises seven kinds of puzzle. The improver sees only which thoughts went wrong in three other kinds. A judge it can't touch tries each fix on three more kinds, lets both versions practise a little more, and keeps the fix only if it helps there and costs under 3 points on what was practised. Scores are on puzzles neither had seen.

| Change in right answers | Practised | New stories | New kinds | Mixes |
| --- | --- | --- | --- | --- |
| Start | 90 | 70 | 23 | 2 |
| Extra practice only | +1 | +1 | 0 | 0 |
| Random fixes, same judge | -1 | +1 | +9 | +14 |
| Improver map | 0 | +3 | +12 | +15 |
| Improver map that may change itself | 0 | +2 | +12 | +15 |
| "Don't answer while part of the story is unused", put in by hand | -6 | +3 | +20 | +41 |

- The loop works: fixes found this way help on kinds nobody practised. Nearly all of them say "don't answer too early".
- The judge does the work so far. The improver map's lead over random fixes (2.5 points, margin 3.5) could be luck. It does find a fix sooner: after 10 tries 20 of 42 maps had one, against 12.
- Changing itself made no difference: 18 tries, 1 kept. Most changes touched a choice that didn't matter for the next map, so both versions earned the same.
- The menu of situations was written knowing that answering too early was the weak spot.
- The fix put in by hand is stronger, but the judge would refuse it for what it costs on practised puzzles.

Each fix can be taken out again without a trace, and earlier versions of the improver map are kept.

## Smaller maps (Kiva's idea: once maps are right, reward the smaller one)

`node slim.mjs 8 [map.json=all]` closes links a few at a time and undoes every batch that costs even one right answer, so right answers always come first. 8 fresh maps, hormones on "all", 576 links each, 201 of them ever used. Never-practised puzzles come from new random seeds, one set for the judge and another for these scores.

| | Links left | Practised | New stories | New wording | Mixes | Steps |
| --- | --- | --- | --- | --- | --- | --- |
| Whole map | 576 | 97% | 93% | 69% | 69% | 6.1 |
| Least used first, judge sees practised puzzles only | 69 | 98% | 93% | 73% | 36% | 5.9 |
| Least used first, judge sees never-practised ones too | 103 | 97% | 93% | 72% | 73% | 6.0 |
| Picked by luck, judge sees never-practised ones too | 327 | 97% | 94% | 75% | 74% | 5.9 |

- The judge has to see never-practised puzzles. Judged on practised ones alone, mixes fall by 33 points, give or take 19.
- Choosing what to close matters: three times smaller than by luck.
- It does not generalise to kinds the judge never saw (`node slim.mjs split 12`, 12 maps, 3 kinds of mix, the judge sees one): unseen kinds fall from 77 to 30%, or 40% if the closed links are opened again when the slim map finds no answer. So links that were never used are what a map meets new kinds with.
- Smaller is not faster: steps per puzzle stay the same.

## Asking less

Kiva's first run of 2.7 asked far too much. `node asks.mjs 8 3` and `node newkinds.mjs 16 6` say why and what helps. The stand-in for the model is wrong 30% of the time.

- Only 3 to 7 in 100 questions led to a lesson. In thoughts that ended wrong, 63% of the replies were right all the same; the map took a wrong step elsewhere.
- Starting with the worked examples of every practice puzzle, the ones Solo thinks with (`SET.starter` 'all'), and with choices learned in Solo: 0.2 questions a puzzle in the first round instead of 3.0, and 60 instead of 22% right on never-practised puzzles. Choices from Solo alone, or practising alone first, help only a little.
- With 4 kinds of puzzle kept from the start, the model is still worth having, and only there. After 6 rounds, for the new kinds:

| | Questions, new kinds (round 1, 6) | Questions, known kinds (round 6) | Right, new kinds, never practised |
| --- | --- | --- | --- |
| No model | 0, 0 | 0 | 32% |
| Asks when stuck or wrong | 2.2, 0.8 | 0.1 | 60% |
| The same, with notes (`SET.notes`, Kiva's idea) | 2.2, 0.2 | 0.0 | 58% |
| Notes, and asks only when stuck (`SET.askWhen`) | 1.9, 0.1 | 0.0 | 62% |
| As in 2.7, from the easy puzzles only | 4.7, 1.2 | 1.2 | 48% |

`newkinds-real.mjs` ran the fourth row with the real Qwen3 1.7B on three maps, with two new kinds each (`results/newkinds-real.json`): no questions at all on kinds it knew, 83 to 97% right there. The new kinds depended on the kind: one map stayed at 44% with about 5 questions a puzzle, another reached 81% and stopped asking.

## Order, review, and asking more when stuck for good

All with the stand-in that is wrong 30% of the time, notes on.

- **Easy, then medium, then hard** (`node order.mjs 12 10`): from the small start it asks 152 instead of 472 questions in the first round, but after 10 rounds it is level with mixed practice, on practised and never-practised puzzles (-0.1 ±3.9 points), and so is an order by route length.
- **Review** (`node order.mjs 16 6 .3 review`): without any, easy puzzles fall to 77% by round 3. With 1 in 10 from earlier levels they stay at 90%, and more changes nothing clear.
- **Asking more when a puzzle keeps going wrong** (`SET.askMore`, Kiva's idea; `node more.mjs 8 16`): once a puzzle was tried four times and is hardly ever right, the map asks about it even if it believes it knows, and avoids every reply that failed. At most six times a puzzle. From the small start: practised +5.0 ±2.0 points, never practised +3.2 ±1.4, the five hardest kinds +9.7 ±2.2, for a quarter more questions. From the examples of every practice puzzle there is little left to gain (+1.1 ±0.7). Without the limit it asks more and is not clearly better.

## Lessons: a coach that asks the model about what keeps failing

Kiva's Lifeline +Coach run in 2.8 kept none of 115 fixes. On that saved map none of 1,296 possible coach sentences helps more than 1 of the 6 stories that are never right: the memory lacks a pattern there, or has a wrong one, and a coach that can only hold a step back or try it sooner cannot mend that.

- `SET.coachTools` 'lessons' (off to start): the coach takes a puzzle that keeps failing and asks the model for one step about only two or three lines that belong together. The map finishes alone. What led to a right thought is a lesson, and the judge tries it in a copy of the memory. `SET.coachWhen` 'stuck': no work while nothing keeps failing.
- `node lessons.mjs 20 10 .3 easy` (stand-in wrong 30% of the time, small start, tested alone): never practised +10.2 ±3.2 points against no coach. With steps picked by luck +7.0 ±3.0. The coach's own choice against luck: +3.2 ±4.2, so not proven, though it also needed fewer questions (488 against 563). On 8 other maps: +7.8 and +4.0.
- `node focus.mjs <folder or pretend> <map> <ids>`: lessons on one saved map. With the real Qwen3 1.7B all 6 stories that were never right in that run got a right answer. The three about where a thing is were right for the right reason, in 8 calls. The three about who is afraid of what were right by luck (84 calls): the thought was about someone else. So a lesson now counts only if the thought rests on everything the question names (`onTopic`); after 5 rounds of a map with every worked example, 679 of 683 right thoughts do.

- **Two stories that still failed on a laptop in 2.11** (lessons: 42, 46 and 44 of 48; without: 42 each time). In one, every right answer in practice came by luck, so the coach never saw it as failing. Now right answers that leave out what the question names don't hide a failing puzzle. In the other, a lesson about "wolves" and "a wolf" was kept as if the two had nothing to do with each other, so it never helped with sheep.
- **Concepts that unify themselves** (Kiva's idea, `SET.kin` 'on', off to start). "Wolves are afraid of cats" and "Winona is a wolf" give "Winona is afraid of cats": "wolves" and "wolf" are the only words that drop out, so they were the link. When two puzzles say so, the memory treats them as one concept, and lessons that rest on such a link hold for others too. It replaced a spelling rule written by hand, which did about as well (47.0 of 48 against 46.6).
- `stuck-real.mjs`, the laptop's job outside the browser, real Qwen3 1.7B, 8 maps, all with lessons (`results/stuck-real.json`): 46.6 of 48 against 45.4 without unifying, and 22.8 against 20.6 of 24 stories never practised, better on each of the 8 maps, for the same number of calls. It joined wolves with wolf (7 maps) and cats with cat (8 maps), and nothing wrong. One map never got a good lesson about wolves. A word it has not met twice as a link stays unjoined.
- All puzzles, stand-in wrong 30% of the time, 8 maps, 6 rounds: no certain difference either way, and no words joined, because those puzzles never link two facts by two different words (`WAYS='no coach;kin, no coach;lessons, picked by the coach;lessons, kin' node lessons.mjs 8 6 .3 easy,all`).

- **Fixes for one kind** (made from half the puzzles of a kind, held to that kind, judged on the other half) **and paying for near misses:** no change on 8 maps (`results/coach-own-kind.json`). Not in the engine; `coach-own-kind.patch` keeps the code.
- `lessons-real.mjs`, real Qwen3 1.7B, going on from that saved map for 4 rounds of its 48 short stories and 5 puzzles of each harder kind (`results/lessons-real-*.json`, one map each way). Tested alone:

| | Harder kinds | Never practised | Short stories | Calls |
|---|---|---|---|---|
| Before | 8% | 4% | 77% | |
| Without the coach | 11% | 11% | 77% | 408 |
| With lessons | 23% | 19% | 81% | 580, of which 155 the coach's |

## School: the model writes lessons before practice

`school.mjs`: the model walks through four practice puzzles of each kind before the map practises. What it writes counts only if a second puzzle of that kind agrees with it, and is then trusted. Real Qwen3 1.7B, one map each, 5 rounds (`school.mjs /tmp/lab 801 1 5`):

| Start | Teaching calls | All calls | Practised | Never practised |
|---|---|---|---|---|
| Easy puzzles' examples | 0 | 558 | 45% | 24% |
| School | 630 | 1204 | 51% | 39% |
| Examples of every practice puzzle, ours | 0 | 132 | 74% | 59% |

72% of the 300 sentences the model wrote were right. Of the 169 that a second puzzle agreed with, 88% were. With the stand-in (6 maps, wrong 30% of the time): +11 ±9 points never practised against the small start; without the agreement rule school does harm (-14 ±7).

## A map that makes up its own practice

Joining two puzzles the map got right into a new one: rules, results and limits in [dream.md](dream.md) (`dream.mjs`).

## Big start and small start together

Two maps that swap what they know when stuck do no better than one big-start map with the same practice. Setting aside our own lessons that never led to a right answer does help, and is a switch in the engine (`SET.idle`, off to start). Rules, written first, and results: `pair.md`.

## Extra practice where two maps differ

Neither extra practice where two maps differ nor flipped questions back to back helped. One map that practises its wrong puzzles once more after each round gains a little, 62.1 to 64.5% never practised over 48 maps with a stand-in LLM: [differ.md](differ.md) (`differ.mjs`).
