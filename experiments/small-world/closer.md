# Two small additions to the gate: rules, written before the first score

The gate in [gate.md](gate.md) took maps from 46 to 78% right in busy scenes, but that is still 15 points below quiet scenes, and 5 were allowed. That trial named two likely causes. Each gets one small fix.

**Other things held back** (`closely` in `senses.mjs`). The gate lets in whatever a person does once their name has come up. Now it holds back a happening done to a thing that has not come up: "Ana picked up the lamp" when the ring is asked for. "Ana went to the barn" still gets in, because nothing is done to the barn. It tells the two apart by the small word before the thing ("to", "in"), not by knowing verbs or rooms.

**Read first** (`readFirst` in `closer.mjs`). The answer is not offered while a happening that was let in can still be named. This is a switch put into the engine for this trial only. `src/` stays as it is.

On 3,000 busy scenes that are not scored, the new gate lets in 4 of 15 lines, the old one 6. The answer could still be worked out from them every time, by a checker that is not the map. With the old gate one scene in five has more than 9 happenings let in, so *read first* alone can run out of its 12 steps there. With the new gate it is 2 in 100.

**Sides**, all practising as in gate.md: *no gate, practised quiet scenes*; *gate as it was*; *other things held back*; *read first* (with the old gate); *both*. All but the first practise busy scenes. Gate and *read first* also apply to the puzzles.

**What counts.** 48 maps a side (twice as many as before, since the limits are small), 12 rounds, scenes and held-back puzzles from a random seed no trial used (7761). *Both* is the side that is judged.

- *Yes* if *both* beats *gate as it was* in busy scenes by more than the 95% margin, is not more than 5 points lower in busy scenes than in quiet ones, and is not more than 2 points below *gate as it was* in quiet scenes, nor more than 2 below *no gate, practised quiet scenes* in new stories and new wording.
- *No gain* if it does not beat *gate as it was*.
- If only one fix alone passes, that is a lead and needs a run of its own on a new seed.

Sentences that arrive while the map thinks are looked at only after a yes.

The scripts were tried on one map a side with other scored puzzles (6621). Its scores were seen, and nothing was changed because of them.

# Results

**By the rules: a gain, but not a yes.** *Both* beats the gate as it was in busy scenes, but busy scenes stay 8.8 points below quiet ones (5 allowed), and new wording is 2.5 below maps without a gate (2 allowed). One fix does all the good and the other does harm. 48 maps a side, 12 rounds, about 5 minutes on four cores (`node closer.mjs 48 12 5700 7761`, `results/closer-5700.json`). Right answers in %:

| | Busy scenes | Quiet scenes | Busy below quiet | New stories | New wording | No answer in a busy scene |
|---|---|---|---|---|---|---|
| No gate, practised quiet scenes | 41.2 | 92.9 | 51.6 | 81.5 | 42.8 | 49.8 |
| Gate as it was | 78.8 | 91.3 | 12.5 | 79.4 | 42.1 | 6.2 |
| **Other things held back** | **85.0** | **93.3** | **8.3** | **83.6** | **41.0** | **1.9** |
| Read first | 72.1 | 89.3 | 17.2 | 77.0 | 39.4 | 16.3 |
| Both | 82.6 | 91.4 | 8.8 | 80.6 | 40.3 | 2.8 |

- **Holding other things back helps.** Against the gate as it was: busy scenes +6.3 ±2.1, new stories +4.2 ±1.8, practised puzzles +1.9 ±0.7, quiet scenes +2.0 ±2.2, new wording -1.1 ±1.4. It does not pass alone either: 8.3 points below quiet scenes. It was not the side that was judged, so this is a lead.
- **Reading everything first does harm.** Against the gate as it was: busy scenes -6.7 ±1.8, new stories -2.4 ±1.8, practised puzzles -2.7 ±1.0. In busy scenes, thoughts that end without an answer go from 6 to 16 in 100. "Who had it first" falls from 76 to 41%.
- **What is still hard:** "stays where it was left" (54%), "carried" (78%) and "who has it now" (82%).

**A likely reason for much of the rest, seen afterwards.** The engine never writes the same sentence twice. When Ben goes to the cellar, then the barn, then the cellar again, the second visit to the cellar is never named, so the map ends with the barn. In a look at four maps with other things held back (seed 6621), 52 of 200 busy "carried" and "left" questions had a line that was said twice among those let in. 33 of those were wrong (63%), against 30 of the other 148 (20%). That is a link, not yet a proof: scenes with repeats are also longer. Another mistake is older: the map moves a thing along with somebody who has already put it down.

**Limits.** As in gate.md. The new gate leans on small words such as "to" and "in", so it needs plain sentences like these.

**Worth trying next:** let the engine name a happening again when it happens again, behind a switch of its own. No gate can fix that one. Sentences that arrive while the map thinks were not tried, since this was not a yes.

**Tried since:** [again.md](again.md). Not a clear gain, but it helps where something happens twice.
