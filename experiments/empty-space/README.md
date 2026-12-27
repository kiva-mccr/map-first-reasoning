# Trial: growing new steps from empty space

Asked for by Kiva on 27 December 2026. Lab only, nothing here is in the page or in `src/`. The question: hide a step we know is useful, and see whether looking at the hole it leaves finds it again more often than asking the same language model for a new step without the hole.

## The rules, written before any scored run

- **Space.** Each step is placed by the meaning of its sentence (bge-base-en-v1.5, 768 numbers), measured from the middle of the known steps. How maps use the steps comes from maps that practised without the hidden step.
- **Hidden steps.** The 15 that lie on a shortest right route of some practice puzzle, one at a time. The 7 others were used to choose settings and are not scored.
- **Holes.** On those 7, the emptiest spots were further from the hidden step than spots picked by luck. Spots whose corners are close together did best with two different meaning models, so those are "the hole". The emptiest spots stay in as a way of their own, because that was the idea as first told.
- **Five ways, same model, same list of known steps, same number of calls:** plain (no spot), a lucky spot, the emptiest spots, the holes, and the holes with sharpening (half the calls make drafts, the drafts nearest their hole are rewritten, twice).
- **Reinvented** means: from the same kind of lines it draws the same conclusion as the hidden step, in any wording. A sentence that also says something false, or draws a second conclusion that a known step already draws, still counts if the hidden conclusion is in it. A sentence about one story only does not count.
- **Judging.** All different proposals for a hidden step are put in one shuffled list without saying which way made them, and judged once.
- **Scores.** The share of calls that reinvent the step; how many of the 15 were found at all; how many are among the five proposals nearest a hole.
- **It counts as a yes** only if the holes beat both plain asking and lucky spots by more than the margin over the 15 steps.

`node holes.mjs spare|useful` looks at the space alone, `node grow.mjs` asks the model, `node judge.mjs` makes the blind list and the scores. Models, their answers and the verdicts stay outside the repository (`LAB`, default `/tmp/gs`).

## Result: no

The holes did not beat plain asking or lucky spots by more than the margin, with either model, so by the rule above the answer is no.

| Share of calls that reinvent the hidden step (steps found, of 15) | Qwen3 1.7B, 24 calls a step | Qwen3 4B, 12 calls a step |
| --- | --- | --- |
| Plain | 0.3% (1) | 0.6% (1) |
| Lucky spot | 0.3% (1) | 0% (0) |
| Emptiest spots | 0% (0) | 0% (0) |
| Holes | 1.4% (2) | 0% (0) |
| Holes, sharpened | 0.6% (2) | 0% (0) |
| Added later, 12 calls: the two known steps nearest the hidden one | 0% (0) | 0% (0) |
| Added later, 12 calls: a practice puzzle the map keeps failing | 2.8% (3) | 19.4% (7) |

Holes minus plain: +1.1 ±1.5 points (1.7B), -0.6 ±1.1 (4B). Failed puzzle minus plain: +2.5 ±3.5 (1.7B), +18.9 ±13.0 (4B).

- **The space alone** (`holes.mjs useful`): the 8 emptiest spots come nearer the hidden step than only 32% of lucky picks do, the holes 43%. Luck is 50%. The setting chosen on the 7 spare steps did not hold up.
- **More steps do not help** (`dense.mjs`): with 25, 50 or 100 of the other ideas in `ideas.txt` added, holes stay at or below luck (25 to 51%) and the emptiest spots below it (27 to 43%), with two meaning models. Claude wrote those ideas, so they are only a stand-in for a grown map.
- **The place is not enough.** Shown the hidden step's two true neighbours, both models still found none.
- **The failed puzzle** comes with its right answer, so that way knows more than the others. It was added after the first results, and its proposals can be recognised in the list, so its judging was not blind. The puzzles are from the kind the map fails most without the hidden step.
- **Strictness.** The table counts only sentences that do the hidden step's one job. Counting those that chain two steps or cover only part of the job, the failed puzzle gives 5.6% (5 steps) and 36.7% (12), the holes 3.1% (3) and 0% (0). For `runs`, `catches` and `flip` other steps can do the work, so no failed puzzle points at them.

## The trial for a grown step

`node trial.mjs 6 4 <out>`, 6 maps for each hidden step, no language model, so this part is simulated: a reinvented step is given the hidden step's prepared answers, a useless one only repeats the last line.

| Never-practised puzzles | All | Those that need the hidden step |
| --- | --- | --- |
| Without it | 53% | 10% |
| With it back | 56% | 50% |
| With a useless step instead | 53% | 11% |
| With it back and four useless ones | 56% | 44% |

A judge that looks for a rise of 20 points in any one kind of puzzle lets in 67% of the real steps and 0% of the useless ones. A judge that looks at the overall score cannot tell them apart well (2 points: 50 and 17%). The 20-point bar was picked from these same runs. Whether a language model can also write a new step's worked examples was not tried.

# Second test: growing a step from the puzzles a map fails

The first test hinted that failed puzzles show a gap better than empty space does. That hint came afterwards, showed the right answer, and was not judged blind. This test repeats it properly. Lab only: `grown.mjs`, `failed.mjs`, nothing in `src/`.

## The rules, written before any scored run

- **Hidden steps:** 9, each needed for a kind of puzzle the map always fails without it. The two counting steps are left out: a grown step can't add numbers here, even with our own words and examples.
- **Four ways to ask, same model, same list of known steps, 8 calls each:** a puzzle of the kind the map fails, with its right answer; the same puzzles without the answer; a kind it can already solve, with the answer; no puzzle.
- **Then the same for all:** the three sentences a way wrote most often go on. The model fills their blanks on three failed practice puzzles, which gives the worked examples the memory needs. It is not shown the answers there.
- **Trial period:** three maps that practised without the step go on with and without it. It stays if some kind of puzzle rises by 20 points and all together fall by less than 2, looking only at practice puzzles the model was not shown. Of several, the one with the largest rise stays.
- **Score:** right answers of four new maps on puzzles never practised, from a new random seed used for nothing else, on the kinds that need the hidden step. Nobody judges anything, so nothing can favour a way. If no step stayed, the score is that of the map without one.
- **It counts as a yes** only if the failed puzzles beat no puzzle and solved puzzles by more than the margin over the 9 steps. The answer matters if with and without differ by more than the margin.
- **Wording,** as in the first test, judged in one shuffled list without the way, before the scores are looked at.
- The parts were tried out on `gets`, `rule`, `belongs` and `ruleout` with our own wording, never with sentences the model wrote.
- Worked examples of the other steps stay in the memory, so a grown step that words its conclusion as the hidden one did has it easier.

## Result: yes with the 4B, not shown with the 1.7B

Right answers on never-practised puzzles that need the hidden step. The maps get 5% without it and 46% with the original step.

| Shown to the model | Qwen3 4B | Steps kept, of 9 | Qwen3 1.7B | Steps kept, of 9 |
| --- | --- | --- | --- | --- |
| A failed puzzle and its answer | 18% (gain 13 ±10) | 6 | 20% (gain 15 ±18) | 3 |
| A failed puzzle, no answer | 16% (gain 11 ±11) | 6 | 12% (gain 6 ±12) | 3 |
| A puzzle it can solve | 5% (gain 0) | 0 | 11% (gain 5 ±11) | 2 |
| No puzzle | 5% (gain 0) | 0 | 5% (gain 0) | 0 |

- **By the rule above, yes for the 4B:** failed puzzles with the answer beat both no puzzle and solved puzzles by 13 ±10 points. Over all never-practised puzzles that is 48 to 49%, because each hidden step matters for few of them.
- **The answer** made no difference with the 4B (1 ±2). With the 1.7B the difference is within the margin (8 ±11).
- **Wording, judged without the way:** the 4B wrote the hidden step in 17% of tries with the answer (6 of 9 steps) and 24% without (5 of 9), and never when shown a solved puzzle or none. The 1.7B: 1% and 3% (1 of 9). It mostly retells the story or asks its question again.
- **The trial period does not check that a step makes sense.** It kept "[Someone] chases [someone], so [someone] runs away" for puzzles about giving, and "When [X] is [this] than [Y], and [Y] is [that] than [Z], then [X] is [result] than [Z]" for puzzles about what animals fear. Such steps work through their worked examples while the sentence in the thread is nonsense. A thought that is meant to be read needs a check of its own.
- **Never regained:** `because`, `ruleout` and `liar`. The 4B did write all three in words. For `ruleout`, tried out with our own wording, the worked examples only had two choices and did not carry over to three or four.
- Half of the sentences that went on (46 of 93 and 49 of 102) got no worked example and ended there.
- Nine steps and four maps a score, so the margins are wide. Not tried: Lifeline asking while it runs, the browser, or more than one missing step at a time.

# Third test: is a new step's sentence true?

The trial period keeps steps that work while their sentence is nonsense. This test puts a judge in front of it. `truth.mjs` holds it.

## Rules, written before any judge had read a grown step

- **What is judged:** each worked example of a new step, as the reader would see it: the lines it names, and the sentence with its blanks filled in. An example the judge calls false is dropped, with all that built on it. If not more than half of a step's examples are left, the step is out before its trial.
- **Judges:** the small checker the page already has for reading by meaning (`src/checker.js`), here asked whether the lines make the sentence true; Qwen3 4B; Qwen3 1.7B, the one that runs on a laptop. The models answer yes or no and are shown five examples of kinds that are in no puzzle.
- **Settled beforehand** on the engine's own steps, true ones and spoiled ones. The checker's bar was chosen on six steps that are never hidden. Even at its best it is right only 66% of the time there, where guessing gives 50%, so little is expected of it.
- **New steps:** the 4B writes a new batch with other random seeds, from failed puzzles with and without the answer, for the same 9 hidden steps. The steps of the second test are judged as well, but their trials had been read before, so the new batch counts.
- **What is true:** Claude labels every worked example by hand, in one shuffled list, before the judges or the trial have seen the batch. True: someone who sees only those lines would agree with all the sentence says. Clumsy: true, but a reader would stumble. False: the rest. A step is false if half or more of its examples are.
- **Compared:** no judge, each judge, and the hand labels as a judge that makes no mistakes. One step is kept for each hidden one: the largest rise among those that pass both judge and trial.
- **Score:** as before, four new maps on never-practised puzzles that need the hidden step, from a new random seed.
- **Also read:** a shuffled sample of the thoughts the kept steps write on those puzzles, labelled the same way without knowing which judge let them in. A true step can still be used wrongly.
- **Different sizes for different jobs** (Kiva's idea, added before any new step had been written or read): the same 4B sentences also go through with the 1.7B filling in their worked examples, so the 4B only invents. Counted too: 4B calls for each step kept.
- **A judge is good enough** if at most 1 in 10 of the steps it lets through to the end is false, and the gain in score falls by no more than a quarter.

## Result: the LLM is a good judge, the small checker is not

Right answers on never-practised puzzles that need the hidden step; 4% without a new step. "False" counts kept steps whose sentence is false by the hand labels.

| Judge before the trial | 4B writes and fills: score | Kept, false | 4B writes, 1.7B fills: score | Kept, false |
| --- | --- | --- | --- | --- |
| None | 18% (gain 15 ±10) | 16, 2 | 14% (gain 11 ±10) | 18, 3 |
| Small checker | 18% (gain 15 ±10) | 16, 2 | 13% (gain 10 ±11) | 17, 2 |
| Qwen3 4B | 23% (gain 19 ±17) | 11, 0 | 13% (gain 9 ±11) | 11, 1 |
| Qwen3 1.7B | 24% (gain 21 ±17) | 14, 1 | 14% (gain 10 ±11) | 14, 2 |
| Hand labels | 22% (gain 19 ±15) | 13, 0 | 11% (gain 7 ±8) | 15, 0 |

- **By the rule above** the 4B is good enough both times, the 1.7B only when the 4B also fills the blanks (1 of 14 false, against 2 of 14). No judge changed the score by more than the margin.
- **Single examples:** the 4B let through 1 of 14 and 4 of 28 false ones, the 1.7B 4 of 14 and 9 of 28. Each also threw out about one true one in six. The small checker let through 39 of 42 false ones: it notices that the same words are there, not whether they fit together.
- **A true step can still write false thoughts.** Of the thoughts read from the kept steps, 7 of 24 were false with the 4B as judge of the steps (2 of 20 with the 1.7B filling). The memory puts a wrong word in a blank: a lamp where the story has a ticket, or a hen that is afraid because swimmers are.
- **Added afterwards:** asked about those very thoughts, the 4B let through 2 of 35 false ones and 44 of 45 true ones, the 1.7B 9 of 35 and 41 of 45. So checking while the map writes looks possible. What that costs in calls and does to the score was not tried.
- **Calls to the 4B:** 16 for each missing step. With the 1.7B filling and judging, 144 calls gave a kept step for 6 of the 9 hidden ones, so 24 for each. Of those 6, one raised nothing and two are false by the hand labels. With the 4B doing everything, 399 calls for 5 steps, about 80 each.
- **Never regained with a true step:** `because`, `ruleout` and `liar`, as before; `belongs` only with the 4B filling.
- **Limits:** nine steps, four maps, one batch, one person's labels, and that person is the one who built the test. The thoughts were labelled after the scores had been seen, and some could be guessed to come from a false step. Nothing ran in the browser or in Lifeline.
