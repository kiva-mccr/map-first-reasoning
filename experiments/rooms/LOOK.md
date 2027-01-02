# Escape rooms with "See what is so now"

The step comes from `../relay-add-on/`: the map reads off what is so after everything that happened ("Now the iron key is in the jar"), one thing at a time, starting from its newest thought and going back to the question. Code works out what is so. Whether and when to look is the map's choice, learned as for every other step. The step can only matter in rooms where things are moved.

Two things turned up while tuning, so they are measured apart from the step:

- **Board.** The shared board of the page (a switch, off to start) blocked every line of "what has to come first" and didn't notice that a thing had been put somewhere else, because it had no way to read those lines. Here it gets six more wordings. It then refuses to build on a place that is no longer true.
- **24 steps** instead of 12, as in the first score.

## Rules, written before the test

- Tuned on the 120 practice rooms and on rooms made with the seeds 991 to 993, with maps 300 to 303. No held-back room was looked at.
- 12 maps a side, new seeds (8200 on), 10 rounds, as in `README.md`. No LLM.
- Test rooms: the 80 held back in the pack, and 240 more of the same kinds and sizes (seeds 6001 to 6003).
- Five sides: as today with 12 steps; with 24; the step with 24; the board that reads rooms with 24; the board and the step with 24.
- **The step passes** if the longer rooms of "where it is now" are at least 10 points better with it than without it, both with 24 steps and no board, the 95% interval over the maps stays above 0, and no other kind is more than 5 points worse. The board passes by the same rule. Whether the step adds anything to the board is reported too.
- **Loosely told rooms.** The held rooms in which things are moved, those of the pack and of seed 6001 (60), are first put into plain lines by Qwen3 4B, which never sees the question (`read-told.mjs`). The same maps then think about those lines. Beside it, the same LLM alone, step by step. Reported, no pass or fail.

`node look.mjs 12 10 8200 long pack,6001,6002,6003 out.json`

## Result, 2 January 2027

Right answers in %, 12 maps, 80 rooms of each longer kind and 40 of each mix.

| | As today, 12 steps | 24 steps | 24, the step | 24, board that reads rooms | 24, board and step |
| --- | --- | --- | --- | --- | --- |
| Where it is now, longer | 14 ±8 | 54 ±5 | 70 ±16 | **100 ±0** | 95 ±10 |
| What opens what, longer | 29 ±0 | 29 ±0 | 29 ±0 | 29 ±0 | 29 ±0 |
| What has to come first, longer | 23 ±4 | 24 ±4 | 23 ±4 | 20 ±3 | 21 ±3 |
| Mix: opens and now | 15 ±9 | 48 ±9 | 30 ±12 | 45 ±4 | 44 ±7 |
| Mix: opens and first | 43 ±0 | 43 ±0 | 43 ±0 | 43 ±0 | 43 ±0 |

- **The step did not pass.** In "where it is now" it is 16 points better, but that may be luck (-1 to 34), and in the mix it is 18 points worse (-33 to -4).
- **The board passed.** With the rooms' wordings it is 46 points better in "where it is now" (40 to 52), and no kind is more than 5 points worse. The step adds nothing to it (-5, -16 to 5). Once the map may not build on a place that is over, looking again isn't needed.
- **It doesn't touch the other kinds.** There the map still answers before its chain reaches the door, mostly no better than luck.
- Not tested: whether the six new wordings change anything for the page's usual puzzles.

## Loosely told rooms

60 rooms (40 "where it is now", 20 of the mix), Qwen3 4B, on a processor. Right answers in %.

| | Where it is now | Mix: opens and now |
| --- | --- | --- |
| LLM alone, step by step, no examples | 3 | 50 |
| LLM alone, after four practice rooms worked out (`alone-shown.mjs`) | 68 | 60 |
| LLM reads, map as today with 24 steps | 52 | 41 |
| LLM reads, map with the board that reads rooms | **88** | 35 |
| LLM reads, map with the board and the step | 83 | 34 |

- **In "where it is now" the LLM and the map together beat the same LLM alone**, by 20 points (one map against the LLM, 3 to 38 over the rooms). Without examples the LLM mostly named the bag instead of the room, so that row is no fair comparison. The examples were added afterwards for that reason.
- The LLM wrote 96% of the lines right in those rooms, but only 76% in the mix. It was shown just one short example about locks.
- The rooms are made by code and close to what the map practised, so this says little about stories by people.
