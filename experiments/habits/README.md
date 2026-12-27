# Trial: habits of thinking from philosophy, taught once at the start

Asked for by Kiva on 27 December 2026. Claude is the teacher, once, before the map practises. The plain lessons and "Nothing left" are now two engine switches, off to start (see "In the engine"); the rest stays in this folder. No language model was used except in the last test, "With a real small model": every blank is filled from remembered worked examples, as in Lifeline when it thinks alone.

| Habit | From | Step |
| --- | --- | --- |
| Suppose it | Zeno, Euclid | "Suppose [claim]." then "[X] can't be in [place] and in [other place], so it is not true that [claim]." |
| Test the claim | Socrates | "[claim] would mean that [X] is [trait], and it is not, so it is not true that [claim]." |
| Prove it wrong | Popper | "[X] is a [kind] and is not [trait], so [who] is wrong." |
| Tell them apart | Leibniz | "[X] is [trait] and [Y] is not, so [X] is not [Y]." |
| More than one explanation | Epicurus | "[X] is not [trait], so that is not why [result], but [cause] would be." |
| Work backwards | Aristotle | the two unused steps "The question asks for" and "To find, first find", then "Nothing else is needed for [thing], so start at [place]." |
| Nothing left | Descartes | "Nothing left in the story changes [claim]." |
| Still a choice | Pyrrho | "[claim] still leaves more than one, so rule another out." |

The names are loose nods, not scholarship. The last two are the steps of the earlier trial, offered only where the word rule in `judge.js` says they are true.

**Puzzles** (`puzzles.mjs`): six new kinds, one for each of the first six habits. The 192 held-back ones (`held.json`) were locked in a commit before any step was written. The same author wrote puzzles and habits.

**Arms** (`bench.mjs`): all start from today's big start (worked examples of every practice puzzle) and practise the same 173 easy and harder puzzles plus 54 new ones, 15 rounds. "Lessons in old words" gets the same reasoning written with the step the map already has ("From A and B, it follows that C"). It shows whether a habit helps as a step of its own, or whether only the lesson matters.

## Choosing (`results/choose-200-*.json`)

- Each of the five habits that work something out helps only the kind it was written for. None helps old kinds.
- "Suppose it" does harm among the others: it can be said at every "or", so it crowds the map. "Still a choice" does nothing or harm.
- Six were kept: all but those two. Hormones "all" were kept on, because without them mixes stay near 0.

## Final score (`results/final-900-all.json`)

24 maps, hormones "all", held-back puzzles scored once. Margins between maps are 1 to 4 points.

| Never practised, right | Old: stories | wording | mixes | New: stories | wording | mixes |
| --- | --- | --- | --- | --- | --- | --- |
| Today's big start | 79 | 51 | 25 | 23 | 20 | 15 |
| Lessons in old words | 82 | 50 | 25 | 75 | 42 | 55 |
| All eight habits | 82 | 52 | 19 | 87 | 36 | 26 |
| Six habits | 82 | 53 | 42 | 90 | 36 | 28 |

## Fairness re-check (`results/again-1300-all.json`)

In the final score "lessons in old words" also happened to teach the old step "Follow the rule" in more forms, which decided one mix. Here every arm gets the same examples of old steps, on new puzzles and new maps. The kinds of mix were known by now, so this is weaker evidence than a locked score, and nothing about the habits was changed.

| Never practised, right | Old: stories | wording | mixes | New: stories | wording | mixes |
| --- | --- | --- | --- | --- | --- | --- |
| Today's big start | 80 | 50 | 26 | 37 | 22 | 20 |
| Lessons in old words | 81 | 50 | 22 | 62 | 38 | 61 |
| All eight habits | 84 | 52 | 21 | 87 | 31 | 54 |
| Six habits | 81 | 53 | 41 | 88 | 29 | 53 |

## What it means

- Being taught matters most. Both ways of teaching beat practice alone by far on the new kinds. That part is expected: today's steps can hardly say the reasoning these puzzles need, and much of what today's start gets right there is luck between two options.
- As steps of their own the habits are better at the kind they were taught (+15 and +26 points), but the plain "it follows" lessons carry over better to mixes (28 and 7 points ahead) and to new wording (6 and 10 ahead).
- On old kinds the gain is in mixes (+17 ±4, +15 ±6). It comes mostly from "Nothing left": without it the other five reach 30 in the final score. That repeats the earlier trial.
- No loss on old practised puzzles (88 against 84 and 86).

## Second test: plain lessons plus "Nothing left" (`results/next-1700-all.json`)

24 new maps and new puzzles for each arm, set up as in the fairness re-check. The old mixes now also hold the pack's own three kinds. All old kinds were made before the habits existed, so they are the check on puzzles written without the habits in mind. The kinds, though not the puzzles, had been seen in earlier scores.

| Never practised, right | Old: stories | wording | mixes | New: stories | wording | mixes |
| --- | --- | --- | --- | --- | --- | --- |
| Today's big start | 81 | 50 | 40 | 34 | 21 | 15 |
| Lessons in old words | 83 | 49 | 42 | 63 | 35 | 54 |
| Lessons in old words, and "Nothing left" | 84 | 52 | 48 | 64 | 34 | 58 |
| Six habits | 82 | 54 | 44 | 83 | 30 | 52 |

- Added to the plain lessons, "Nothing left" gives +6 ±3 on old mixes, +4 ±3 on new mixes and +4 ±2 on old practised puzzles. The rest is level.
- Against today's start: +7 ±3 on old mixes, +43 ±1 on new ones, and no loss anywhere.
- The six habits stay 19 ±2 points better on new stories of the kinds they were written for.

## In the engine

Kiva said yes on 27 December 2026 to putting the plain lessons and "Nothing left" on the page. They are two switches in `src/`, both off to start: `SET.lessons` (the worked examples of 54 thinking puzzles go into a map's memory, also into one saved earlier) and `SET.unused` (the extra step). `node shipped.mjs 16 2100`, fresh maps and puzzles, right in %:

| Never practised | Old: stories | wording | mixes | New: stories | wording | mixes |
| --- | --- | --- | --- | --- | --- | --- |
| Both off | 86 | 48 | 43 | 7 | 1 | 11 |
| Lessons | 84 | 48 | 41 | 63 | 28 | 50 |
| The step | 86 | 52 | 46 | 7 | 1 | 18 |
| Both on | 88 | 50 | 49 | 64 | 28 | 54 |

Both off is lower here than "today" above, which also got worked examples of old steps in the new kinds. In Solo (`shipped.mjs 12 2100 given`) the lessons change nothing, because the puzzle table writes the sentences there. The step gives a few points.

## Six further ways of thinking (`more-*.mjs`)

Kiva asked for more. All six are plain lessons on top of both switches: what makes the difference and what is shared (Mill), either way (Chrysippus), seen rather than heard (Nyaya), one thing with two names (Frege), one cause for both (Ockham). The 192 held-back puzzles were locked before the lessons were written. Final score, 16 maps, scored once (`results/more-final-2700.json`):

| Never practised | Old: stories | wording | mixes | First six kinds: stories | mixes | Further six: stories | wording | mixes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Both switches on | 85 | 54 | 52 | 69 | 56 | 14 | 19 | 35 |
| And six further lessons | 85 | 52 | 51 | 68 | 56 | 82 | 67 | 50 |

- More lessons don't crowd the map: nothing else moves by more than 3 points.
- Again each lesson helps only its own kind. "One cause for both" didn't work (30 against 33). Two of the four mixes, those that end in a rule, are never solved.
- Five of the six are now in the engine's lessons switch, without "one cause for both".

### Five of them in the lessons switch (`five.mjs`, `results/five-3300.json`)

The engine as it is now, 16 new maps and newly drawn puzzles, no language model, the extra step on everywhere. All sides practise the same puzzles, and differ in how many kinds of lesson their memory got.

| Never practised | Old: stories | wording | mixes | First six kinds: stories | wording | mixes | Five new kinds: stories | wording | mixes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| No lessons | 82 | 56 | 47 | 3 | 3 | 21 | 13 | 13 | 19 |
| Six kinds | 81 | 55 | 49 | 77 | 37 | 60 | 13 | 13 | 19 |
| Eleven kinds | 82 | 52 | 48 | 75 | 34 | 60 | 91 | 78 | 50 |

- This time the added lessons have a small price: old wording 3 points down (give or take 3) and the first six kinds' stories and wording 2 down (give or take 2).
- By kind, new stories: the difference 92, in common 67, either way 96, seen 100, two names 100 (67 without lessons).
- The runs above this table used the engine with six kinds of lesson and 54 thinking puzzles (pull request 45). `shipped.mjs`, `more-bench.mjs` and `real.mjs` now give other numbers.

## With a real small model (`results/real.jsonl`)

Qwen3 1.7B, Lifeline, set up like a laptop run of 27 December: today's big start, hormones off, two rounds of practice. Same four maps on each side, right answers per map. The new kinds are the 24 stories in `THINKING.held`.

| Never practised | Big start | And the step | And lessons and the step |
| --- | --- | --- | --- |
| New kinds, of 24 | 3, 2, 2, 3 (10%) | 3, 2, 3, 4 (13%) | 12, 13, 15, 12 (54%) |
| Model calls a new-kind puzzle | 4.0 | 3.5 | 0.4 |
| Old stories, of 52 | 38, 33, 41, 28 (67%) | 35, 46, 35, 37 (74%) | 36, 41, 41, 32 (72%) |
| Old wording, of 52 | 30, 23, 35, 26 (55%) | 33, 35, 34, 31 (64%) | 32, 34, 35, 30 (63%) |
| Old mixes, of 24 | 7, 8, 8, 0 (24%) | 16, 16, 8, 7 (49%) | 8, 8, 8, 8 (33%) |
| All old, of 128 | 75, 64, 84, 54 (54%) | 84, 97, 77, 75 (65%) | 76, 83, 84, 70 (61%) |

- The lessons' gain on the new kinds is the same size on every map, and needs a tenth of the calls. Without lessons, four calls a puzzle hardly help.
- On the old kinds the step alone gains on three maps and loses on one (+9, +33, -7, +21). With the lessons too: +1, +19, 0, +16. Four maps are too few to call either sure, or to say that the step alone is better.
- The side with lessons also practised the 54 thinking puzzles, so it had more practice. The new kinds were written by the same teacher as the lessons.
- The laptop's big start got 38, 35 and 8 (81 of 128) with one map. This ran outside the browser, on a processor.

## Why some kinds got worse with philosophy on (`losses*.mjs`, 27 December)

A laptop run of version 2.12 (real Qwen3 1.7B, one map, practised puzzles) lost on three kinds with philosophy on: drop 7 to 0 of 9, giver 3 to 0, least 5 to 2. All wrong answers on drop came straight after "Nothing left in the story changes ...".

**With a stand-in for the model**, wrong 30% of the time, 24 maps, puzzles never practised, set up like the queue (big start, hormones off, 3 rounds over everything and the thinking puzzles). `losses.mjs 24 500 ... 3 52001`, `results/losses-500.json`:

| Never practised | Philosophy off | On | On, with the fix |
| --- | --- | --- | --- |
| drop | 71 | 42 | 62 |
| giver | 51 | 10 | 48 |
| least | 55 | 39 | 45 |
| gifts, giver's mirror | 30 | 97 | 82 |
| most, least's mirror | 55 | 69 | 80 |
| Other stories, all but the first three | 76 | 92 | 93 |
| Other wording, all but the first three | 61 | 71 | 69 |
| Mixes | 12 | 26 | 29 |
| All old kinds | 56 | 61 | 66 |
| New kinds | 54 | 65 | 64 |

So the loss is real and not one map's luck. With only one of the two on, same maps (`results/losses-500-parts.json`): the step alone gives drop 48, giver 19, least 30, and the lessons alone 75, 28, 62. So the step causes the loss on drop and least. On giver both take a share.

Two causes, both in the step:

- **The step vouches for claims that are untrue or beside the question.** After "Omar put down the map. Omar went to the attic", it said nothing changes "the map is in the attic", because it only looked at lines after the last one used. For "who had the lamp first", it could say so about the last holder but never about the first.
- **It hid who was to blame.** After a wrong answer the last step takes the full blame, which was now always "answer after nothing left". The step that vouched for the wrong claim got a quarter, so the map did not learn to stop trusting it for that question.

The fix (`losses-fixes.mjs`) is `dropped`, `before`, `blame` and `place`, together: look at a skipped line about the same thing, look backwards for "before that", give the step the full blame, and learn what comes next apart for each kind of line it vouched for. They were chosen on other maps and puzzles (`results/losses-200.json`), then scored once. A fifth, `pair`, helped least but cost its mirror, most, so it was left out.

**With the real Qwen3 1.7B**, 6 maps (`losses-real.mjs`, `results/losses-real.jsonl`), right answers per map, never practised:

| Of 8 (last row of 152) | On | On, with the fix |
| --- | --- | --- |
| drop | 0, 6, 0, 0, 0, 0 (13%) | 3, 2, 3, 3, 3, 2 (33%) |
| giver | 1, 0, 0, 4, 0, 1 (13%) | 2, 4, 8, 4, 2, 7 (56%) |
| least | 1, 0, 1, 6, 4, 3 (31%) | 3, 2, 5, 3, 7, 7 (56%) |
| gifts | 8, 8, 8, 8, 8, 8 (100%) | 4, 8, 1, 8, 8, 8 (77%) |
| most | 8, 8, 8, 3, 8, 8 (90%) | 8, 8, 7, 8, 2, 5 (79%) |
| All old kinds, of 152 | 75, 82, 72, 74, 75, 76 (50%) | 77, 83, 81, 85, 81, 85 (54%) |

- The fix is better in total on all six maps, for about as many calls (48 and 45 in practice). On practised puzzles drop goes from 9 to 59%, giver from 22 to 76%, least from 56 to 87%, and gifts from 100 to 76%.
- The price is on the mirrors: gifts asks who has it now and giver who had it first, from the same story. A map that trusts one less trusts the other more. New wording of drop and least stays weak.
- Not in `src/`. It needs a switch, and Kiva's yes.
- Philosophy off, real model, map 1 only (it asks about 20 times as much, so one map): drop 1, giver 4, least 7, gifts 2, most 5 of 8, all old kinds 72 of 152, new kinds 12 of 44 against 29 and 30.
- Not tried: hormones or curiosity on, more than 3 rounds, saving and loading a map with the new kind of link.

## Limits

- New wording fails for three of the six new kinds whatever the habits: the memory ties "what is asked for" and "which part is the answer" to the exact question, so a new question gets no answer. In Lifeline that is where the LLM is asked. The run with a real model above scored new stories only, not new wording of the new kinds.
- Puzzles with a rule that fails, then a rule, are never solved by any arm.
- Each kind of mix is all or nothing for most maps, so four kinds are a small sample.

Run: `node check.mjs`, `node bench.mjs choose 16 200`, `node bench.mjs final 24 900 "<arms>" all`, `node bench.mjs next 24 1700 "<arms>" all`, `node families.mjs results/<file>`, `node compare.mjs results/<file> "<arm>" "<arm>"`.
