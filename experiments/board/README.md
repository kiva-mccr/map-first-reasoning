# Trial: exact facts passed between thoughts

This was a lab trial. Cards, board and signs together became the switch `useboard` in version 2.19 (`src/memory/board.js`). One identity for each thing did not. The question: does the map answer better if its thoughts pass on exact facts, on one board that every thought can see, instead of only sentences?

## Rules, written before the scored runs

- **Four ideas, each with its own switch in `engine.mjs`:** a card under every line (`cards`), one identity for each thing (`same`), one shared board (`board`), and signs read off the board when the map picks a step (`signs`).
- **Tuning** was done on puzzles from random seed 70001 with maps 1 to 8. Scores are on seed 72001 with maps 401 and up, which nothing here was tuned on.
- **It counts as a gain** if it is larger than its margin over the maps, compared map by map with the same map number without the idea.
- Five ways to weigh the signs were tried while tuning. `record2` was picked there and is the only one that is scored.
- The stand-in for the LLM is wrong 30% of the time.
- The one-sign question came up after the first scores, so it was scored on a third set: seed 73001, maps 601 and up.
- The real LLM ran on the puzzles of seed 72001, with maps 501 to 506.

## Result

**Cards, board and signs together help clearly. Alone, each does little or moves the mistakes elsewhere.** Right answers on 172 never-practised puzzles, in %, against the same maps without the ideas:

| | Without | Cards | Board | Signs | Cards and board | All three |
| --- | --- | --- | --- | --- | --- | --- |
| With philosophy's lessons, 16 maps | 68.2 | +4.7 ±2.3 | +0.9 ±2.0 | +0.5 ±2.0 | +5.1 ±2.1 | **+12.3 ±2.8** |
| Those lessons without the step "Nothing left", 16 maps | 62.4 | +0.5 ±2.4 | +4.8 ±1.7 | +6.5 ±2.7 | +3.8 ±1.8 | **+15.5 ±2.8** |
| No lessons, 16 maps | 52.4 | +1.1 ±0.7 | +4.2 ±1.6 | +8.9 ±1.8 | +5.5 ±1.5 | **+19.2 ±2.6** |
| Second fresh set, with lessons, 16 maps | 65.5 | | | | | **+8.9 ±2.2** |
| Second fresh set, no lessons, 16 maps | 47.4 | | | | | **+16.2 ±1.8** |
| **Real Qwen3 1.7B, with lessons, 6 maps** | 65.4 | | | | | **+8.7 ±1.1** |

With the real LLM all six maps got better, by 7 to 10.5 points:

| Of 100 puzzles, real LLM | Without | All three |
| --- | --- | --- |
| Right | 65.4 | 74.1 |
| Stopped too early | 11.3 | 7.4 |
| Used the wrong fact | 16.7 | 11.9 |
| Rested on a false thought | 5.9 | 3.6 |
| No answer | 0.7 | 3.0 |
| LLM calls a puzzle | 0.17 | 0.23 |

**Where the gain comes from.** With the real LLM, all of it comes from three of the 27 kinds of puzzle:

| | Without | All three | Why |
| --- | --- | --- | --- |
| Somebody puts a thing down and walks on | 33% | 100% | The board knows they no longer have it. |
| A thing is given away, then carried | 0% | 85% | "Max has the ball" on a card is as good a start as "Max picked up the ball". |
| A liar, and a box that stands in a room | 0% | 40% | A sign says the story goes on from the box. |

The other 24 kinds together stay level with the real LLM. With the stand-in they go from 76.9 to 78.5% with lessons and from 58.0 to 67.1% without.

**What got worse.** "Who is the tallest?" fell from 84 to 54% with the stand-in and from 77 to 52% with the real LLM (there within the margin), and who has a thing now from 100 to 92% with the stand-in. The map mixes these up with their mirror questions, "the shortest" and "who had it first", which are weak with and without the ideas. No sign says which way round a question goes.

**The signs.** The map sees four plain sentences at each choice, such as "the story goes on from what it could answer", and keeps for each how often a step was right under it. What worked is comparing that with how often the step is right as a rule. The way the map weighs question words did not work well here, because the strengths of all signs climb to the top. Leaving out one sign at a time, only that one was clearly missed (-3.9 ±3.1). But on the second fresh set that sign alone gave +4.5 ±3.1, against +8.9 ±2.2 for all four, so all four stay.

**One identity for each thing** was tried on the same puzzles told more loosely, with "that ring" and "it" after the first mention (8 maps): 58.1 to 62.1% alone (+3.9 ±1.6), 72.3% with the rest, and LLM calls fell from 0.59 to 0.16 a puzzle. The loose stories and the rule that reads them were written by the same hand, so this shows that it works, not how much real stories gain. It does not read "Deers are afraid of storms" as "every deer". Joining "wolves" and "a wolf" is already in the page as a switch (`kin`), learned by the map itself.

**Every copy checked** was not tried apart. It is part of the cards here, and `made-up/` has its own trial.

## Limits

- The cards and the board read set wordings (picked up, put down, gave, went to, is in). A story in other words leaves the board empty. That is the weak spot, and nothing here tests it.
- The board holds two hand-written rules: who has a thing, and where somebody is. It does not say where a carried thing is. That is still a thought of the map.
- The signs were written after reading wrong answers on puzzles of the same kinds. The scored puzzles are new, the kinds are not.
- The three kinds that gain were among the wrong answers that were read, so expect less on other puzzles.
- Nothing ran in the browser.

## Running it

`node check.mjs` shows that nothing differs from release 2.16 with the switches off. `trial.mjs` holds the arms, `diagnose.mjs` sorts the wrong answers before any change, `real.mjs` and `read-real.mjs` are the real LLM. Scores are in `results/`.
