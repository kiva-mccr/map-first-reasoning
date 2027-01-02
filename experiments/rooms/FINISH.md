# Escape rooms: finishing the chain

With the board of `LOOK.md` the map solved "where it is now", but in the rooms with locks and with an order it answered before its chain of thoughts reached the door. Reading its thoughts showed two causes:

- **It couldn't start a second chain.** An old rule lets "what follows from two facts" only go on from something newer. Once the first chain led nowhere, such as to the box of junk, answering was all that was left.
- **Nothing told it that a chain was finished.** It always answered from the newest line.

Two changes, each tried apart (`finish.mjs`):

- **More chains.** When nothing goes on from the newest line, "what follows" may start from any two facts again.
- **Learned ends.** The map remembers from what kind of line its answers came and how often those were right: "worked out, *it* opens the door" nearly always, "worked out, *it* gets you the marble" never. It sees that as one more sign when it picks a step, answers from the kind of line that was right most often, and is pulled towards answering when it has one. No rule says that the door matters. Whether the answer itself lies in something else is noted too, and so is whether somebody carried it along.

With these, a thing that was put somewhere else since is no longer said to be in the first place.

## Rules, written before the test

- Tuned on the practice rooms, on rooms made with the seeds 992 and 993, and on the page's usual puzzles, with maps 300 to 303.
- 12 maps a side, new seeds (8400 on), 10 rounds, 24 steps, no LLM. Rooms: the 80 held back in the pack and 240 more (seeds 7001 to 7003). The pack's rooms were in the test of `LOOK.md` too, whose totals were seen.
- Sides: the board alone, with learned ends, with more chains, with both.
- **Both together pass** if the longer rooms of "what opens what" and of "what has to come first" are each at least 10 points better than with the board alone, the 95% interval over the maps stays above 0, and no other kind of room is more than 5 points worse.
- **They don't harm the usual puzzles** if none of the five groups (practised, new stories, other wordings, other stories, mixes) is more than 5 points worse than with the board alone. These were used for tuning with other maps, so this is a check for harm, not proof of a gain.

`node look.mjs 12 10 8400 long pack,7001,7002,7003 out.json` and the same with `usual 1`, with `SIDES='[[0,2,24],[0,3,24],[0,4,24],[0,5,24]]'`.

## Result, 2 January 2027

Right answers in %, 12 maps, 80 rooms of each longer kind and 40 of each mix, 24 steps.

| | Board alone | Learned ends | More chains | Both |
| --- | --- | --- | --- | --- |
| What opens what, longer | 35 ±0 | 35 ±0 | 23 ±6 | **100 ±0** |
| What has to come first, longer | 22 ±3 | 25 ±3 | 100 ±0 | **100 ±0** |
| Where it is now, longer | 100 ±0 | 100 ±0 | 100 ±0 | 100 ±0 |
| Mix: opens and first (never practised) | 40 ±0 | 33 ±7 | 45 ±0 | **100 ±0** |
| Mix: opens and now (never practised) | 47 ±5 | 43 ±6 | 43 ±6 | 41 ±8 |
| Usual: practised | 87 ±1 | 84 ±1 | 86 ±2 | 88 ±1 |
| Usual: new stories | 66 ±1 | 67 ±0 | 66 ±1 | 66 ±1 |
| Usual: other wordings | 60 ±2 | 61 ±2 | 62 ±1 | 62 ±2 |
| Usual: other stories | 89 ±3 | 79 ±4 | 87 ±3 | 82 ±2 |
| Usual: mixes | 100 ±0 | 92 ±9 | 94 ±7 | 99 ±1 |

- **Locks and order went from 35 and 22 to 100%**, and so did a mix the map never practised. Neither change does it alone for the locks: starting another chain is needed to get there, and the learned ends to notice it.
- **By the rules it did not pass in full.** The other mix came out 6.5 points worse (-16 to 4), more than the 5 allowed. There the map has to find out what opens the way and then where that is now, and it stays at luck, as before.
- **It harms some usual puzzles.** The group "other stories" is 7 points worse (-12 to -3), mostly in "who is the oldest or youngest" and "one of them lies". So it can't go into the page as it is.
- Two fixes for that harm were tried afterwards with other maps: telling "oldest" and "youngest" apart in what it remembers, and holding back kinds of lines that were mostly wrong. The harm stayed, so both were dropped.
- The rooms are made by code from a few kinds of sentence. 100% means the map has learned these kinds, not escape rooms in general.

## Loosely told

The 50 held rooms of the pack with locks or an order, Qwen3 4B, on a processor (`told-locks.mjs`). Reported, without a pass mark. The LLM reads one sentence at a time, can only write the forms the map knows, and never sees the question. Its instructions were tuned on practice rooms. Alone, it first sees four practice rooms worked out.

| | What opens what | What comes first | Mix: opens and first | All 50 |
| --- | --- | --- | --- | --- |
| LLM alone | 8 of 20 | 6 of 20 | 7 of 10 | 42% |
| LLM reads, map with the board alone | 9 of 20 | 5 of 20 | 5 of 10 | 38% |
| LLM reads, map with both changes | 20 of 20 | 18 of 20 | 10 of 10 | **96%** |

- The LLM read 99 to 100% of the lines right. Reading whole stories at once it got only 53 to 74% in practice rooms.
- **Not an equal amount of practice:** the map practised 120 rooms ten times, the LLM saw four. And the loose stories come from a fixed list of phrases, some of which are in the reading examples, so people's stories will be read worse.

## Second round: without the harm

Taking the parts out one by one (maps 300 to 303 and 320 to 331) showed what harmed the usual puzzles:

- **The extra pull towards answering.** It overruled the older signs, such as "something that happened has not been looked at". It is gone. The sign can now only hold an answer back, as all others do.
- **Second chains built on what was over.** "The basket is in the dining room" was used after the basket was moved. A fact about where something is no longer counts once the story moved it.

Rules for the second test, written before it: the same as for the first, with new maps (8600 on) and new rooms beside the pack's (seeds 7101 to 7103). If it doesn't pass, no third round. The numbers of the first round come from the code of pull request 52.

### Result of the second round, 2 January 2027

Right answers in %, 12 maps, 24 steps.

| | Board alone | Both changes | Difference |
| --- | --- | --- | --- |
| What opens what, longer | 25 ±0 | **100 ±0** | 75 |
| What has to come first, longer | 32 ±3 | **100 ±0** | 68 (65 to 71) |
| Where it is now, longer | 98 ±3 | 100 ±0 | 2 (-1 to 5) |
| Mix: opens and first (never practised) | 35 ±0 | **100 ±0** | 65 |
| Mix: opens and now (never practised) | 48 ±2 | 40 ±8 | -8 (-18 to 2) |
| Usual: practised | 86 ±1 | **91 ±1** | 5 (4 to 6) |
| Usual: new stories | 66 ±1 | 67 ±0 | 0 (0 to 1) |
| Usual: other wordings | 60 ±3 | **67 ±1** | 7 (4 to 10) |
| Usual: other stories | 89 ±2 | 86 ±1 | -3 (-6 to 0) |
| Usual: mixes | 100 ±0 | 93 ±7 | -7 (-15 to 1) |

- **Not passed in full again, by two mixes.** Both are more than 5 points worse, and both could be luck. As said before the test, there was no third round.
- **The harm is smaller, and there are gains.** "Other stories" lost 3 points instead of 7. Practised puzzles and other wordings are now clearly better.
- **The gains and losses fall on different kinds.** Better: one of them lies, what makes the difference, what they have in common, a rule that fails. Worse: who is the oldest or youngest, plan back from a goal, and how many gifts.
- The rooms told loosely were not run again with this version.
