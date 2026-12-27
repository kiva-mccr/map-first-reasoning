# A gate for when a lot is going on: rules, written before the first score

Busy scenes have three times as many happenings (9 to 18, not 3 to 6), two more people and two more things. The engine names happenings one by one and thinks for 12 steps at most, so without a gate most busy scenes can't be thought through.

**The gate** (`about` in `senses.mjs`) is the simplest one that could work. It knows the question. It lets a line in if the line holds what is asked about, or if its subject has come up in a line that did, and looks again at what it held back when something new comes up. It looks at names and things only. What it holds back stays on a list. "New or surprising", as first planned, would hold nothing back here, because every happening is new.

On 3,000 busy scenes that are not scored it let 7 of 16 lines in on average. Where the independent checker could read the rest of the story, the answer could still be worked out from it every time.

**Not in this trial:** sentences that arrive while the map is already thinking. The gate sees the whole scene before the thought starts.

**Sides.** Every map practises puzzles, and from round 5 on one thought in four is in the world, as in README.md. The question kind with no lesson (*given*) is left out.

- *no gate, practised quiet scenes*: as in the first trial
- *no gate*: practises busy scenes
- *no gate, three times the steps*: the same, with 36 steps allowed, so that the gate isn't only a way around the limit
- *gate by luck*: as many lines as the gate lets in, but any of them, in scenes only
- *gate*: in scenes, and also for the puzzles

**What counts.** 24 maps a side, 12 rounds, scenes and held-back puzzles from a random seed no trial used (7751). The main score is right answers in new busy scenes.

- *Yes* if the gate beats all four other sides there by more than the 95% margin, is not more than 5 points lower in busy scenes than in quiet ones, and new stories and new wording don't fall more than 2 points below *no gate, practised quiet scenes*.
- *No gain* if it does not beat every side without a gate. Then the work stops there.

The scripts were tried on one map a side with other scored puzzles (6621). Its scores were seen, and nothing was changed because of them.

# Results

**By the rules: a clear gain, but not a full yes.** The gate beats every other side in busy scenes and costs nothing on puzzles, but busy scenes stay 15 points harder than quiet ones, and the rule allowed 5. 24 maps a side, 12 rounds, about 4 minutes on four cores (`node gate.mjs 24 12 5600 7751`, `results/gate-5600.json`). Right answers in %, with how much better the gate is:

| | Busy scenes | Quiet scenes | New stories | New wording | Steps in a busy scene |
|---|---|---|---|---|---|
| No gate, practised quiet scenes | 41.2 (+36.9 ±3.2) | 91.9 (+1.6 ±2.1) | 82.8 (+0.9 ±2.7) | 38.1 (-0.2 ±2.2) | 9.2 |
| No gate | 46.4 (+31.6 ±3.2) | 71.3 (+22.2 ±3.5) | 78.5 (+5.1 ±2.9) | 41.9 (-4.0 ±2.4) | 6.1 |
| No gate, three times the steps | 63.7 (+14.4 ±4.0) | 72.8 (+20.7 ±4.4) | 69.2 (+14.4 ±3.4) | 36.3 (+1.6 ±2.9) | 16.2 |
| Gate by luck | 18.2 (+59.9 ±1.9) | 36.1 (+57.5 ±2.1) | 78.7 (+5.0 ±2.4) | 41.1 (-3.2 ±3.3) | 6.5 |
| **Gate** | **78.1** | **93.5** | **83.7** | **37.9** | **5.7** |

- **It is not only a way around the step limit.** With three times the steps and no gate, maps take 16 steps instead of 6 and are right less often. They also get worse at puzzles.
- **What is let in matters, not how much:** as many lines picked by luck gives 18%.
- **Practice in busy scenes without a gate does harm:** quiet scenes and new stories both fall.
- **What is still hard:** "stays where it was left" (50%) and "who has it now" (58%). In a look at one map afterwards, two things stood out. The gate also lets in what the same people do with other things, so the map may answer about the wrong gift. And it may answer before it has read every happening.

**Limits.** The gate's rule was written by hand and knows the question. The scenes are our own, with plain sentences. A scene is whole before the thought starts.

**Worth trying next:** hold back what those people do with other things, and answer only once everything let in has been read. Both are small.

**Tried since:** [closer.md](closer.md). The first helps, the second does harm.
