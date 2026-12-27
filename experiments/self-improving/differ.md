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

# Results

**By the rules: no, for both ideas.** Stand-in LLM, 24 maps a side (`results/differ-7100.json`). Older kinds never practised, right in %, one answer a side:

| | All | New stories | New wording | Mixes | Requests |
|---|---|---|---|---|---|
| One map | 62.1 | 82.3 | 59.7 | 23.7 | 209 |
| One map, flipped back to back | 63.0 | 83.5 | 59.8 | 25.6 | 211 |
| One map, extra where it was wrong | **65.6** | 86.7 | 63.9 | 23.7 | 340 |
| Two maps, apart | 62.6 | 82.0 | 56.8 | 33.3 | 59 |
| Two maps, extra where they differ | 62.9 | 81.5 | 59.0 | 30.8 | 154 |
| Two maps, extra where wrong | 64.4 | 80.7 | 62.6 | 33.0 | 357 |
| Two maps, extra where they differ, flipped | 63.7 | 83.1 | 59.2 | 31.6 | 150 |

- Extra where they differ, against two maps apart: +0.2 ±1.3.
- Flipped back to back: +0.9 ±3.2 with one map, +0.8 ±1.8 on top of the extra practice.
- Two maps with extra where they differ, against one map with as many thoughts: +0.7 ±2.8. With flipped as well +1.6 ±2.6.
- One of two maps apart is right on 70.3%, their one answer on 62.6%. Choosing between them is still the limit, as in `pair.md`.

**One map with extra practice where it was wrong: a small gain that held.** +3.5 ±3.1 at first, and +2.4 ±2.2 on 48 new maps and new puzzles (62.1 to 64.5%, `results/differ-7300.json`). It asks the LLM 1.6 times as often. The thinking puzzles don't change (-0.5 ±1.8), practised ones go from 90.2 to 92.1%.

It also loosened the flip between "who has it now" and "who had it first": in the first run 2 of 24 maps were at 75% or more on one and at most 25% on the other, against 12 of 24 with one plain map. That count was looked at afterwards. Few maps are good at both even so (23 against 15% in the second run).

**Not checked with the real LLM.** A run with Qwen3 1.7B was started on a processor and stopped before any map had finished. Maps differ so much that the 6 planned ones would give a margin of about 6 points, more than the gain itself. `differ-real.mjs` is ready for a faster computer: about 50 maps are needed to see 2 to 3 points.

Run: `node differ.mjs 24 8 7100`, then `node differ.mjs 48 8 7300 .3 'one map/one map, extra where wrong'`.
