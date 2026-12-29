# Thoughts that split and meet, while answering

A lab trial. In a second one, [the map builds its own ways to meet](BUILT.md). The map that answers has one path: at each hop it takes one step, and a step reads a few sentences and gives one answer. Here a question may split into several lines of thought. Each line follows one thing through the story and leaves notes. The lines meet when one has what another needs.

## Rules for the real run, written down before it

1. **The comparison.** The map that improves a map (`../improver`) runs as it did, 16 thoughts side by side, 60 rounds, blank maps, all twenty kinds of bAbI at once. The map that answers either has one path or may split. Same seeds, same practice puzzles. 12 maps a side, seeds 501 to 512, which nothing here was tuned on.
2. **The puzzles.** Tuning used bAbI's training part. The score is on 20 puzzles of each kind from its test part, 400 in all, read for the first time in this run.
3. **Each way to meet alone**, 6 maps a side, seeds 501 to 506.
4. **Longer routes.** bAbI's routes always have two steps. The finished maps also get 40 new routes of three steps and 40 of four, in the same wording, that nothing ever practised. Lines that really meet should manage these as well.
5. A gain counts as clear if it is more than two standard errors from zero.

## How it works

| Way to meet | What the lines do | Example |
| --- | --- | --- |
| End to end | The first line finds who or what the next one has to follow. | Where is the milk? → Sandra put it down → where was Sandra then? |
| From both ends | One line starts at each thing the question names, until they share a thing. | A route, or whether one square is left of another. |
| Gathered | One line for each thing around what was asked. Code counts what belongs. | How many objects is Mary carrying? |
| Moment by moment | The same smaller question after every sentence, put in a row. | Where was the apple before the office? |

- **What the map learns by itself:** which words are things, what each form of sentence means for a line ("dropped" ends holding, "The [1] is south of the [2]" means go north), which other question to borrow from, and when to split at all. A way is an option beside the map's own steps and is picked by the same links. All of it is counted from practice with right answers.
- **What is built in:** the four ways themselves, that the newest sentence counts, the number words, and one word added to the list of little words ("than").
- Every line can be read. `tell()` gives the lines and their meeting in sentences.
- `TRY.ways` in `../improver/story.mjs` turns it on, and `WAY` in `ways.mjs` has one switch for each way. With it off the map and the improver are the same as before, to the last digit.

## Results

| | Right, 400 new puzzles | Routes of 3 steps | Routes of 4 steps |
| --- | --- | --- | --- |
| One path, 12 maps | 52.1% | 0% | 0% |
| **May split, 12 maps** | **78.9%**, +26.8 ± 2.6 | **79%** | **73%** |

± is one standard error. All 12 maps got better, by 10 to 40 points.

| Kind of puzzle | One path | May split |
| --- | --- | --- |
| Finding the way | 2% | 86% |
| Counting what someone carries | 2% | 92% |
| Above, below, left, right | 2% | 69% |
| Where was it before | 27% | 100% |
| What someone carries | 37% | 100% |
| Where is a thing | 40% | 90% |
| What fits in what | 34% | 73% |
| Why someone goes | 45% | 75% |
| Where, by time of day | 55% | 35% |

The other eleven kinds together go from 72 to 78%. Time of day got worse: the new ways are tried there and lead nowhere, and the map does not always learn to leave them alone.

**Each way alone**, 6 maps, gain over the same maps with one path: from both ends +8.2 ± 2.9, gathered +4.7 ± 2.8, end to end -3.4 ± 4.6, moment by moment 0.0, all four +22.4 ± 4.2. So only both ends is clear by itself. End to end took "Where is a thing" to 88%, but with it these maps lost as much elsewhere. Moment by moment asks its smaller question end to end, so it does nothing without that way.

**Longer routes:** 6 of 12 maps get every one right, 3 get 70 to 95%, and 3 only 15 to 30%. Practice never held a route of more than two steps.

**Time:** a map takes about 113 seconds instead of 45.

## What this does not show

- The four ways were designed after seeing which kinds of puzzle one path could not do. The scored puzzles are new, the kinds are not. So this shows that splitting and meeting can hold what one path cannot, not that the map would invent a way to meet.
- bAbI's stories come from a few templates. Whether lines find their things in freely worded stories is open.
- The map learns from right answers, also about sentences on ways it did not take. The map with one path has no such lessons, so part of the gain may come from learning that way.
- Nothing ran in the page, and no LLM took part.

## Running it

`node check.mjs` needs no files. `run.mjs` needs `PUZZLES`, a JSON file of puzzles cut from bAbI (Weston and others, 2015, CC BY 3.0), which stays outside the repository.
