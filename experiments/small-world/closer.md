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
