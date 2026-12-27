# Naming a happening again when it happens again: rules, written before the first score

[closer.md](closer.md) ended on a fault: the engine never writes the same sentence twice. When Ben goes to the cellar, then the barn, then the cellar again, the map can't name the second visit, nor say again that the flute is in the cellar.

**The fix** (`SET.again` in `again.mjs`, a switch put into the engine for this trial only; `src/` stays as it is):

- A happening can be named once for every time the story tells it.
- A fact can be said again only if a happening named since then leads to it and something else was worked out in between. So it is news again, not an echo.

On that one story with three visits to the cellar, a map that has practised five rounds goes from 0 to 200 right in 200 tries. With the switch off, 1.7 and 2.1 behave exactly as before (the comparison of `test/same.mjs`, run on the changed engine), and so do 1,038 thoughts filled from memory, which that comparison doesn't cover.

**Sides:** *no gate, practised quiet scenes*; *gate as it was*; *other things held back*, the fix that helped; *and named again*, which adds this one. *Read first* did harm and is left out.

**What counts.** 48 maps a side, 12 rounds, scenes and held-back puzzles from a random seed no trial used (7781). *And named again* is the side that is judged.

- *Yes* if it beats *other things held back* in busy scenes by more than the 95% margin, is not more than 5 points lower in busy scenes than in quiet ones, and is not more than 2 points below *other things held back* in quiet scenes, nor more than 2 below *no gate, practised quiet scenes* in new stories and new wording.
- *No gain* if it does not beat *other things held back*.
- Also shown: busy scenes with and without a line that is let in twice. If the fault is the cause, the gain is in the first kind.
- *Other things held back* against *gate as it was* is a second look at that lead, on new puzzles.

After this trial the work stops, whatever comes out.

Seed 7771 was planned first, but a slip ran two maps a side on it before these rules were written. Its scores were seen, so it isn't used, and nothing was changed because of them.
