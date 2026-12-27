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

# Results

**By the rules: no gain.** *And named again* is 1.5 ±1.7 better than *other things held back* in busy scenes, so the difference may be luck. 48 maps a side, 12 rounds (`node again.mjs 48 12 5900 7781`, `results/again-5900.json`). Right answers in %:

| | Busy scenes | A line said twice | No line said twice | Quiet scenes | Busy below quiet | New stories | New wording |
|---|---|---|---|---|---|---|---|
| No gate, practised quiet scenes | 42.1 | 30.8 | 52.3 | 91.4 | 49.3 | 83.7 | 40.9 |
| Gate as it was | 79.0 | 53.2 | 85.2 | 90.0 | 11.0 | 82.1 | 41.1 |
| Other things held back | 88.3 | 63.2 | 92.8 | 92.6 | 4.4 | 83.7 | 40.8 |
| **And named again** | **89.8** | **73.7** | **92.7** | **93.0** | **3.2** | **83.4** | **39.6** |

- **It does help where the fault shows, but that is seldom.** In busy scenes with a line said twice, +10.5 ±3.0. Those are only 15 in 100 of the busy scenes, too few to move the main score past its margin. Without such a line nothing changes: -0.1 ±1.7.
- **It costs nothing that can be measured** in quiet scenes, new stories, new wording or practised puzzles.
- **The fault was only part of the reason.** Even with the fix, scenes with a repeated line stay 19 points below the others. They are also longer.
- **Holding other things back holds up on new puzzles:** 9.2 ±1.7 better than the gate as it was in busy scenes. Here busy scenes were 4.4 points below quiet ones, inside the 5 allowed. In closer.md it was 8.3, so whether it passes that mark depends on the scenes drawn.
- **Still hardest:** "stays where it was left", 65% with or without the fix.

**Limits.** As in gate.md and closer.md. The two kinds of busy scene were looked at as planned, but the rules judge the main score only. The work stops here.
