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
