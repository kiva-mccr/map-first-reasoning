# Ways to meet that the map builds itself

In the [first trial](README.md) the four ways to split and meet were built in. Here the map gets none of them, only small general parts, and the improving map puts parts together.

## Rules for the real run, written down before it

1. **Five sides**, 12 maps each, seeds 601 to 612, 60 rounds, the same puzzles: one path; the four ways given; the four ways given, and the map learns when not to split ("careful"); ways it built, careful; and the same with every part picked by luck, under the same judge.
2. **Puzzles.** Practice has the twenty kinds of bAbI and five new kinds told over the same stories (`new-kinds.mjs`): where somebody went next, how many rooms they were in, where they were at first, how many steps a route has, and where a thing was next. The four given ways cannot answer the first four of these. Scores are on bAbI's test part, 20 puzzles a kind, and on 20 new ones a kind told over stories from that part. Tuning used the training part only. Those 400 bAbI puzzles were scored once before, in the first trial, and nothing was changed because of a single one of them.
3. **Questions.** Do built ways beat one path? How close do they come to the given ones on bAbI, and do they do better on the four new kinds? Does learning which part to add beat luck? Does careful mend the fall on "where, by time of day" without costing elsewhere?
4. bAbI and the new kinds are scored apart, each kind counting the same. A gain is clear if it is more than two standard errors from zero.
5. The improving map does one extra round of building after each of its usual rounds, so built maps think more. Time is reported.

## The parts

A way is a row of parts. The improving map adds one at a time, tries the whole way on failed stories, changes a part, and hands the best of 16 thoughts to the judge.

| | Parts |
| --- | --- |
| Begin lines | at the first thing asked, at the last, at each |
| Walk | follow the newest sentence; split up and follow everything it is told with; stay at that moment; whichever moment fits; walk on until two lines share a thing |
| Say | the thing it got to, all that belong, how many belong, the way in words, how long the way is, which answer the way speaks for |
| Row | ask another way at every moment, then take the one before, the one after, the first, the last, or count the different ones |

**Ways become parts of ways.** A row can ask any way that was kept. A way that is mostly right, but adds nothing because the map could answer that already, is kept as a part only.

What a sentence means for a line is counted from practice, for each way apart, as in the first trial.

## Results

12 maps a side. ± is one standard error.

| | bAbI, 20 kinds | New kinds 1 to 4 | New kind 5 | Routes of 4 steps | Seconds a map |
| --- | --- | --- | --- | --- | --- |
| One path | 44.9% | 8% | 8% | 0% | 35 |
| Four ways given | 76.7% | 37% | 100% | 17% | 128 |
| Four ways given, careful | 79.4% | 31% | 99% | 38% | 182 |
| **Ways it built** | **76.8%** | **96%** | 51% | 57% | 316 |
| Built, parts picked by luck | 75.1% | 77% | 46% | 56% | 293 |

- **Built ways do as well as the given ones on bAbI** (+0.1 ± 1.3), and 31.9 ± 2.3 better than one path. All 12 maps got better.
- **On the four new kinds they are far ahead of the given ways:** +58.8 ± 2.9, on all 12 maps.
- **It found again what was given before.** 10 of 12 maps built "a line at each thing asked, walk on until they share one, put the way in words". It also built what nobody gave it: 11 maps built "count the sentences on the way", and many built "ask where somebody is at every moment, and count the different ones".
- **Learning which part to add is not clearly better than luck:** +18.6 ± 9.7 on the four new kinds, +1.6 ± 1.4 on bAbI. The parts, trying them out, and the judge do most of the work.
- **Careful** gives +2.7 ± 1.2 on bAbI, just clear, and costs 5.4 ± 1.4 on the new kinds. On "where, by time of day" it gives +5.4 ± 9.1, so nothing can be said. The fall of the first trial did not show up again: here one path got 30%, given ways 38%, careful ones 43%.
- The weakest spots of built ways against given ones are "where was it before" (65 against 100%), where a thing is (74 against 94%), and new kind 5 (51 against 100%). All three are about a thing that somebody carries, so a line has to go from the thing to the person and on to the room.

## What this does not show

- The parts are still chosen by hand, and the new kinds were written by the same hand that chose them. "Take the first one" and "count the different ones" were made knowing that such questions would come. So the map puts parts together, it does not invent parts.
- The rules above say that the given ways cannot answer the new kinds 1 to 4. That was wrong: with "the one after" and guessing they get 37%.
- Built maps think longer. No side was given the same time.
- bAbI's stories come from a few templates, and no LLM took part.

## Running it

`node check-built.mjs` needs no files and shows a map building ways from nothing in a few seconds. `build-run.mjs` is the comparison.

## On the page

The page of the improver (`../improver/page/`) has a switch for this, “Split and meet”, which starts off. Then the page does exactly what it did before. `along.mjs` puts the building of ways beside the improver's rounds. `node check-page.mjs` checks the switch, saving and opening, the queue and the drawing's words, without any files.
