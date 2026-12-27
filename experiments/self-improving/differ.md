# Extra practice where two maps differ, and flipped questions back to back: rules, written before the first score

On a laptop run, two maps that gave the same answer to a new puzzle were right 74% of the time. When they differed, each was right 35% of the time. And no map was good at both of two opposite questions, such as "Who has it now?" and "Who had it first?". So two ideas are tried here, apart and together. A lab trial only: nothing in `src/` changes.

**Extra where they differ.** Two big-start maps practise every puzzle, each in its own order. After each round, both think once more about the puzzles where their answers differed.

**Flipped questions back to back.** In the order of a round, a "who has it now" puzzle is followed at once by a "who had it first" puzzle of the same size, or the other way round. The same for tallest and shortest. The pack has no two questions about the same story, so the stories differ. No puzzle is added, only the order changes.

**Sides.** One map: plain, flipped, extra where it was wrong. Two maps: apart, extra where they differ, extra where either was wrong, extra where they differ and flipped. The two "wrong" sides show whether a second map is needed at all to find weak puzzles, since in practice the right answer is known.

**Fair.** Every side gets the same number of thoughts in all, 8 times the practice list (272 puzzles), and extra ones count. So each of two maps gets half. Philosophy's lessons and step are on, the big start, hormones and curiosity off, as in the laptop run. The stand-in LLM is wrong 30% of the time. 24 map numbers a side, the same ones on every side. Scored alone, without a model, on held-back puzzles of the older kinds from three new random seeds (6701 to 6703, 384 puzzles) and on the 44 held-back thinking puzzles.

**One answer from two maps**: as in `pair.md`. Nobody tells them who is right.

**What counts.** Older kinds never practised, right, paired by map number. A part helps if its margin (95%) stays above zero:

- *Extra where they differ*: against two maps apart.
- *Flipped*: one map flipped against one map plain. The second look is two maps with both against extra only.
- *Worth doing at all*: the two-map side against one plain map with the same number of thoughts. If it isn't ahead there, one map is simpler and wins.

Looked at, but can't change a verdict: each kind apart, how many maps get at least 75% on both of two opposite questions, the thinking puzzles, practised puzzles, and requests to the model.

A side that helps is then tried with the real Qwen3 1.7B.

# After the first scores

Neither idea passed. One comparison side did gain: one map with extra practice where it was wrong, +3.5 ±3.1. It was one of nine comparisons, so it may be luck. It is checked once more against one plain map, on 48 new map numbers and three new sets of puzzles (6711 to 6713). It counts only if the margin stays above zero there.
