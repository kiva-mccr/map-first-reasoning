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
