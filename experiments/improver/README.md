# A map that improves a map

A trial of self-improvement with no LLM. The **first map** answers questions about short stories and starts with nothing. The **improver** is a second map: it looks at a story the first one gets wrong, writes a new step for it move by move, and a **judge** outside both decides whether the step stays. The improver learns which ways of improving work, and can change its own way of thinking.

## How it works

- **A step** is one sentence: *When the question is “Where is [A]?” and “[A] [B] to the [C]”, the answer is [C].* Letters are blanks. The same letter means the same words.
- **A block** is a smaller question the map asks itself inside a step: *… and asking itself “where is [B]?” gives “[C]”*. Whatever the map can answer by then can be used as a part of something new, also for another kind of question.
- **The improver** has about twenty general moves, such as "take a sentence that holds the answer", "put a blank where the parts share a word" or "ask itself something it can already answer". None of them knows what a puzzle is about. It picks them by learned links, with the same code as the first map (`mind.mjs`), from how things stand in plain sentences: "The draft fits no other story."
- **The judge** lets copies of the first map practise with and without the new step, and compares them on other puzzles. What always giving the same answer would earn does not count, a wrong answer costs a little, the gain must stand out from luck, and it must hold on a second split.
- **On trial:** a harmless step that was refused waits for 40 rounds. It is weighed again with the map as it is by then, and later drafts may build on it.
- **Young steps** get tried in practice although an older step looks better. Without that, a step that is right half the time kept every better one out.
- **Changing itself:** the improver saves rows of its own moves as recipes, changes them, and keeps a change if it leads to better drafts on kinds of question it was not made from.

- **Notes** (`WRITE.notes`, off to start): the map reads the story line by line and writes down what follows, before it answers. A newer note strikes out an older one that says the opposite, a step reads a note only if it names the note's own words, and a step may answer with "how many [A]" or "every [A]", which code counts or lists.

| File | What |
| --- | --- |
| `mind.mjs` | choosing and learning, the same for both maps |
| `story.mjs` | the first map: reading, answering, asking itself |
| `improver.mjs` | the improver, its changes to itself, and the judge |
| `loop.mjs` | one round, saving and opening |
| `data.mjs`, `run.mjs` | puzzles, comparisons |
| `page/` | the page that runs it live, with a queue of tests (`queue.mjs` holds the first plan and what a plan may say). Its switch “Split and meet” uses `../split-and-meet/`: `split.mjs` puts such a thought in words, `split-view.mjs` draws it. `../split-and-meet/check-page.mjs` checks both |
| `lifeline.mjs` | an LLM that is asked only about a kind of question the improver is stuck on, off to start; `lifeline-base`, `-ask` and `-run` do the comparison |
| `with-llm/` | the first design, where an LLM wrote the steps. Far too slow on a processor, and dropped |

Every part has a switch: `HOW`, `SELF` and `BAR` in `improver.mjs`, `TRY` in `story.mjs`, `RULES` in `mind.mjs`.

## Rules for the real run, written down before it

All tuning used the training part of bAbI (Weston and others, 2015, CC BY 3.0) for practice and judging, and its validation part for scores. The real run scores on the test part, which nothing here had been scored on. Practice puzzles are new for every seed. The 460 puzzles of the page's big public test are left out everywhere.

1. **Does the improver get better at improving?** Six lives of 60 rounds. In every life the first map starts blank, with ten kinds of puzzle in turn from two halves of the twenty and new puzzles, and only the improver keeps what it learned. The measure is the share right averaged over a life, because a better improver gets there faster. Lives 5 and 6 are compared with lives 1 and 2 of the same improver. 16 improvers a side.
2. **Against luck.** The same with an improver that picks every move by luck, under the same judge. What the learning one gains from its first lives to its last, beyond what the lucky one gains, is the improver getting better, not the map practising more.
3. **Does changing itself help?** The same with the improver that also changes its own moves. It thinks more a round, so the number of stories it tried drafts on is given too.
4. **Do gains hold up or fade?** One map on all twenty kinds, 400 rounds, 8 maps, scored every 50 rounds.
5. **Against the LLM alone.** Those maps and Qwen3 1.7B on the same 200 puzzles, ten of each kind. This is not a fair race: the map practised on these kinds with the right answers, the LLM did not, and the stories are made from a few templates.

6. **Blocks and steps on trial.** Runs 1 to 5 have both switched off, because on the tuning puzzles they gave no higher score and took two to three times as long (100 rounds, 12 maps: 58% without, 57 to 58% with; 400 rounds on all twenty kinds, 4 maps: 65% without, 64% with steps on trial). Run 4 is done a second time with both on, 8 maps.

7. **Added after run 1 to 3 were known, so a check and not part of the plan.** The improver that changes itself got better from life to life, but it also thinks about four times as much a round. So: twelve lives, 12 new improvers a side, against one that only learns but has 16 thoughts a round instead of 4, which costs about the same. Does the gain show up again, and does it go on after life 6? Same measure, lives 11 and 12 against lives 1 and 2.

8. **Added after check 7 disagreed with run 1.** In check 7 the improver that changes itself gained 2.1 ± 1.8 points by lives 11 and 12, and next to nothing by lives 5 and 6, against 7.9 ± 1.7 in run 1. To settle it: 32 new improvers a side, one that changes itself and one that only learns, six lives, the measure of rule 1. This run alone decides whether the gain is real. All runs together are given as well.

9. **Added after check 7: many thoughts at once.** The improver with 16 thoughts side by side was far ahead of the one that changes itself. So run 4 is done once more with it, on the same 200 puzzles. Its size was picked after seeing test scores, so treat the exact number with care.

10. **An LLM as a lifeline for the improver.** Written down after tuning on eight other maps, before any test score. Maps first go on by themselves for 200 rounds on all twenty kinds, until gains have nearly stopped. Then each goes on for 40 rounds in three ways, all with notes on (`WRITE.notes`): alone; with extra thoughts of the improver's own on the kinds it is stuck on; and with an LLM's suggestions for those kinds, two turns a kind, and two more once another kind has learned something. Extra thoughts and suggestions are polished in the same way and meet the same judge. 8 new maps, bAbI's test part. The measure is the gain in the share right, and what decides is the LLM's lead over the extra thoughts, map by map. All maps meet the same suggestions, written by Qwen3 4B from stories of the validation part, so this shows what these suggestions are worth and not how much another round of asking would vary. The prompt holds one worked example, written by hand, about doors.

11. **Added during run 10, after seeing how much each side tries out.** The side with the LLM tries drafts on two to three times as many stories as the side with extra thoughts, because it polishes two suggestions a turn. So the same 8 maps go on once more with four times the extra thoughts. The LLM's lead has to hold against that too.

Something counts as clear when it is more than two standard errors from zero. Shares "beyond guessing" take off what always giving one answer to each form of question would earn.

## Results

**Runs 1 to 3.** Share right averaged over a life, in percent, on bAbI's test part. 16 improvers a side, two standard errors are about twice the number after ±.

| Improver | Life 1 | 2 | 3 | 4 | 5 | 6 | Lives 5, 6 against 1, 2 | Drafts tried on stories, a life |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| learns and changes itself | 28.7 | 33.8 | 32.3 | 32.7 | 38.2 | 40.1 | **+7.9 ± 1.7** | 230,000 |
| learns | 28.9 | 33.7 | 30.8 | 30.8 | 29.9 | 32.7 | 0.0 ± 1.1 | 57,000 |
| picks by luck | 25.4 | 25.7 | 25.3 | 25.1 | 28.3 | 25.2 | +1.2 ± 1.8 | 49,000 |

- Learning which move to make beats luck (31.2 against 25.8 over all lives), but that is learned within the first life and then stops.
- Here the improver that changes its own moves gains 7.9 ± 2.0 more than the one that only learns. **That was too good.** See the next two runs.

**Check 7.** Twelve new improvers a side, twelve lives.

| Improver | Lives 1 and 2 | 5 and 6 | 11 and 12 | Drafts tried, a life |
| --- | --- | --- | --- | --- |
| changes itself, 4 thoughts a round | 32.1 | 32.9 | 34.2 | 267,000 |
| only learns, 16 thoughts a round | 43.4 | 46.5 | 46.2 | 165,000 |

- The improver that changes itself gained only 2.1 ± 1.8 points.
- **Sixteen thoughts side by side are far better** than four and changing itself: 44.8 ± 0.4 against 33.2 ± 1.2 over the first six lives, for less work.

**Deciding run 8.** 32 new improvers a side, six lives.

| Improver | Lives 1 and 2 | 5 and 6 | Gain |
| --- | --- | --- | --- |
| changes itself | 32.0 | 34.6 | **+2.5 ± 1.0** |
| only learns | 30.9 | 30.5 | -0.4 ± 1.3 |

- So the gain is real but small, about 2 to 3 points over four lives. The lead over the improver that only learns, 3.0 ± 1.6, is just short of clear in this run alone. With all runs together it is 3.9 ± 1.2 (60 and 48 improvers).

**Runs 4 and 5.** All twenty kinds at once, the improver that changes itself, the same 200 puzzles for all.

| | Right |
| --- | --- |
| The map, no LLM, 8 maps, 400 rounds | 66% (58 to 74) |
| Qwen3 1.7B alone, step by step | 59% |

- Every 50 rounds: 35, 44, 52, 56, 60, 64, 66, 66%. Gains fade within one map.
- Not a fair race, see rule 5. The map leads on who gave what to whom, color by example, and why someone goes. The LLM leads on "no longer", on above and below, and on what fits in what.
- Hardly solved: counting (20%), "where was it before" (26%), finding the way (21%), above and below (31%).

**Run 9.** All twenty kinds, 8 maps, 16 thoughts side by side, only learning: **73%** (69 to 77) of the same 200 puzzles, against 66% for run 4 and 59% for the LLM alone. Every 50 rounds: 48, 64, 69, 69, 70, 71, 73, 73%. Still weak: counting (30%), above and below (31%), finding the way (38%), "where was it before" (46%).

**Blocks and steps on trial (rule 6)** were not finished with both on: the run took too long and was stopped. What stands is the tuning result, no gain.

**Runs 10 and 11: an LLM as a lifeline.** Eight new maps that had nearly stopped gaining, scored on 600 puzzles of bAbI's test part. In percent, ± one standard error.

| 40 more rounds | Start | End | Gain | Suggestions kept a map | The lead of the LLM, map by map |
| --- | --- | --- | --- | --- | --- |
| alone | 70.8 | 71.8 | 1.0 ± 0.4 | | 4.6 ± 0.5 |
| extra thoughts | 70.8 | 73.6 | 2.8 ± 0.7 | 1.0 | 2.8 ± 1.0 |
| four times the extra thoughts | 70.8 | 73.1 | 2.4 ± 0.7 | 1.3 | 3.3 ± 0.9 |
| **LLM** | 70.8 | **76.4** | **5.6 ± 0.6** | 2.1 | |

- The LLM's lead is clear against all three. Most of it comes from two of the twenty kinds: counting what someone carries 12 to 64% (extra thoughts: 30%) and listing it 54 to 81% (51%). "Maybe" went from 69 to 80% (73%), "no longer" from 81 to 89% (85%).
- What it brings is an in-between idea the improver never found by itself: *when "[A] picked up the [B]", then [A] is carrying the [B]*, and a step that strikes it out. The improver then finds the other wordings the stories use. Usually one or two of the LLM's steps stay as written.
- Notes get used again. One map learned to keep track of what is carried for "What is John carrying?", and then learned to count with one more step.
- No help on finding the way, "where was it before" and where things are. There the suggestions were wrong or too narrow. "Where was it before" even lost a few points (38 to 31%).
- Some kept steps are lucky guesses, such as *when "[A] dropped milk", the answer is none*.
- **It took a better way of taking notes first.** Before notes, nothing the LLM suggested was kept in the tuning runs, and even perfect steps written by hand got only 40 to 60% of the carrying questions right. With notes they get 95 to 100%.
- Limits: one set of 32 suggestions for all maps, so another round of asking may turn out differently. The kinds of question were known while tuning. Counting and listing are abilities given to the format by hand, not found by the maps. Notes cost time: some runs took three times as long.

## What this says

- A map can improve a map with no LLM, from nothing, and keep the thoughts readable.
- Better thinking about thinking carries over to a blank map and new kinds of puzzle, but weakly so far. Where processing power goes matters more: many different thoughts about one story, with the best one kept.
- Gains within one map come early and then nearly stop, after 150 to 300 rounds. The snowball does not roll by itself yet.
- An LLM asked only when the improver is stuck gets a map past the point where it stops by itself, with 32 short asks for eight maps. The LLM writes no answers. The next question is whether that goes on with more asks, or stops again.
