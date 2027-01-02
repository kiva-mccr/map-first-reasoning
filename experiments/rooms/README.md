# Escape rooms: a first score

200 small escape rooms, `packs/escape-rooms-1.json`, written by `packs/make-rooms.mjs`. Each has one right answer, which is played out again from its sentences (`packs/rooms/play.mjs`), and a tempting wrong one. Each is told twice: in plain lines the map can read by itself, and as a looser story for an LLM to read. They are not in the page.

| Kind | To practise | Held back |
|---|---|---|
| What opens what | 40, with 1 or 2 boxes | 20, with 3 or 4 |
| Where it is now | 40, with 5 or 6 happenings | 20, with 8 |
| What has to come first | 40, with 1 or 2 things between | 20, with 3 or 4 |
| Mix: what opens it, and where that is now | none | 10 |
| Mix: what opens it, and what has to come first | none | 10 |

`node test/rooms.mjs` checks them, also that shortcuts such as "the place named last" do no better than luck.

## What is measured

Written down before the run with the seeds below. It is a starting point to compare later changes with, so there is no pass or fail.

- The map of the page's engine in Lifeline's way of filling blanks, from worked examples, with nobody to ask. No LLM. Plain lines.
- Two sides: the usual puzzles only, and the usual puzzles plus the 120 practice rooms with their worked examples.
- New short rooms (other seed) show whether the kind was learned at all. The held-back ones show longer rooms and mixes.
- Right, tempting, another wrong answer, or none. Picking by luck between the right and the tempting answer gives 50%.

`node score.mjs 12 10 8100 4711`

## Result

12 maps a side, 10 rounds. Right answers in %, with the tempting answer behind it.

| | Usual puzzles only | With practice rooms | With practice rooms and 24 steps instead of 12 |
|---|---|---|---|
| What opens what, new short | 0 / 0 | 50 ±0 / 38 | 50 ±0 / 38 |
| What opens what, longer | 0 / 0 | 45 ±0 / 35 | 45 ±0 / 35 |
| Where it is now, new short | 48 ±4 / 50 | 74 ±13 / 7 | 73 ±8 / 17 |
| Where it is now, longer | 46 ±8 / 48 | 9 ±4 / 2 | 58 ±11 / 29 |
| What has to come first, new short | 0 / 0 | 41 ±3 / 23 | 41 ±3 / 23 |
| What has to come first, longer | 0 / 0 | 30 ±4 / 17 | 30 ±4 / 17 |
| Mix: opens and now | 48 ±12 / 37 | 10 ±6 / 16 | 54 ±7 / 38 |
| Mix: opens and first | 0 / 0 | 50 ±0 / 20 | 50 ±0 / 20 |

- **Practice teaches the map to answer, mostly not to think it through.** Only new short rooms of "where it is now" are clearly better than luck.
- **Longer rooms of "where it is now" mostly run out of steps.** Three in four end with no answer at 12 steps. With 24 steps the map is right a little more often than luck. That column was added after seeing the first two.
- **What the threads show** (read by hand, a few of each kind): the map follows whichever line is newest, also when that is the box of junk, and answers before the chain reaches the door. In "where it is now" it joins places that were true earlier. In "what has to come first" it often answers straight from a line of the story, without checking whether that thing is needed to get out.
- A ± of 0 means all maps did the same, because the newest line decides. It doesn't mean the number is certain: there are only 20 longer rooms of a kind and 10 of a mix.

**Afterwards:** `LOOK.md` tries a step that sees what is so now, and a shared board that can read these rooms. With the board, "where it is now" is solved without an LLM. `FINISH.md` lets the map start another chain and learn when one is finished, which solves the other two kinds.

**Not tried here:** an LLM, the told version, the shared board (it can't read "put down the key in the jar"), more practice rooms.
