# Trial: a map that makes up less

Asked for by Kiva on 28 December 2026. Lab only, nothing here is in the page or in `src/`. The question: how often does a map write a false thought, does that cost right answers, and what stops it?

## Rules, written before the scored runs

- **What is true.** `truth.mjs` works out from a puzzle's story and its right answer whether a thought is true, was true but the story moved on (outdated), false, or no sensible sentence. "False" below means the last two. It was written while reading thoughts of a run of version 2.12 and checked by eye on about 500 of them. A step that only names a goal, copies a story line or states the answer is not counted.
- **How big the problem is:** measured on that run (`measure.mjs`): real Qwen3 1.7B, 25 maps, never-practised puzzles only.
- **Four ideas, in this order:**
  1. *Whole things only* (`SET.whole`): a blank takes only a whole name, thing, number or clause that is in the story or in an earlier step, and only of the sort the worked examples put there. No LLM needed.
  2. *Check before believing* (`SET.believe`): each chosen thought is checked before it is written down. After a no the map takes its next idea. First with a checker that is never wrong, which shows the most this can give, then with a real LLM.
  3. *Say how sure it is:* the share of ways of thinking that give the same answer, set against how often that answer is right.
  4. *Let it say "I'm not sure"*, and what that costs in answers.
- **Never-practised puzzles only,** from random seeds not used for anything else. 70001 was used while building, 71001 is for the scores.
- **It counts as a gain** if it is larger than its margin over the maps, compared map by map with the same map number without the check.
- **Nothing learns from how sure it is.** It is only set against the known answers.
- The stand-in for the LLM is wrong 30% of the time, by putting a random word of the story in a blank. A real LLM writes false sentences that sound right, so the last word is a real one.

## Result

**How big the problem is** (`node measure.mjs <run.jsonl>`, 25 maps, 4,300 goes at never-practised puzzles, real Qwen3 1.7B):

| Who filled the blanks | Thoughts | False | Of these, only passing on an earlier false one |
| --- | --- | --- | --- |
| The LLM | 1,408 | 50% | 28% |
| The map's memory | 9,078 | 10% | 13% |

- The LLM is wrong far more often, but the memory writes so much more that it makes more false thoughts in all (862 against 631). Another 339 could not be sorted, and 7% of the memory's thoughts were outdated.
- **An answer that rests on a false thought is right 17% of the time, others 61%.** But only 30% of the wrong answers rest on one. The rest come from true thoughts, by stopping too early or using the wrong one.
- What was there already: the LLM may only pick words out of the lines it is shown, and the memory only fills what a worked example shows. So pure invention is rare. Mostly the right words are put together wrongly: "nobody is taller than Ben" when somebody is, a liar believed, or "the barn has the map".

**1. Whole things only: a small, nearly free gain with the real LLM.** Eleven maps of that run, with their practice behind them, on 172 new puzzles (`real.mjs`, `read-real.mjs`):

| | No check | Whole things only | And the 4B reads what the LLM wrote | Checker that is never wrong |
| --- | --- | --- | --- | --- |
| Right answers | 59.3% | 60.6% (+1.3 ±0.9) | 61.3% (+2.0 ±1.1) | 63.5% (+4.2 ±1.5) |
| False thoughts | 9.6% | 6.0% (-3.6 ±1.5) | 5.0% (-4.6 ±1.9) | 0 |
| Answers that rest on one | 11.9% | 7.2% (-4.7 ±2.1) | 5.2% (-6.7 ±3.0) | 0 |
| Calls to fill blanks, a puzzle | 0.6 | 0.4 | 0.4, and 0.1 to check | 0.6 |

The eleven maps have different switches but the same map number, so they are not eleven independent tests. With the stand-in, practice included, 16 maps a side: +0.7 ±1.4 with philosophy's lessons. Without them -2.9 ±0.3, all of it on the thinking kinds: a sort of sentence no worked example shows is refused, also when it is true. So the list can hold a map back where it knows nothing yet.

**2. Check before believing: not with these LLMs.** On 320 thoughts of the run, half of them false:

| Checker | False ones let through | True ones stopped |
| --- | --- | --- |
| Qwen3 1.7B | 47% | 26% |
| Qwen3 4B | 12% | 32% |

- An earlier test in `empty-space/` made both look better. Those thoughts were fewer and simpler.
- Checking every thought with the 4B took right answers from 59.6 to 39.6% (-20.1 ±9.2, six maps, 3.5 checks a puzzle): most thoughts are true, so most of what it stops was true, and the map then takes a worse way. The stand-in with the same error rates says the same (-22.0 ±1.8 and -11.4 ±2.1).
- Only reading what the LLM wrote does no harm, because half of that is false anyway: +1.2 ±0.5, six maps.
- **Even a checker that is never wrong gives only 1 to 4 points**, because most wrong answers rest on true thoughts.

**3. How sure it is** (`sure.mjs`, 20 maps, stand-in; `sure-run.mjs` on the run)

- Thinking five times and counting the same answers is honest on average (all five the same: it would say 73%, and 73% are right) but not where it matters: on mixes all five agree on 80% of puzzles and are right on 40% of those. It also says "all five" on 87% of the puzzles, so it hardly tells them apart.
- **Better, and free: three signs of a single thought.** Has this way of thinking ended right before? Was a question put like this in practice? How much of the story did the answer use? Weights were fitted on one set of never-practised puzzles and tried on another.

| It says | Really right, lab maps | Really right, the run's maps with the same weights |
| --- | --- | --- |
| about 20% | 16% | 26% |
| about 40% | 56% | 52% |
| about 60% | 61% | 57% |
| about 80% | 79% | 74% |
| about 94% | 92% | 85% |

So it can tell weak answers from strong ones, but the number itself is off by about 7 points, and by 11 for a kind of puzzle the weights never saw. Without the lessons it is still too sure on mixes (says 38%, right 18%).

**4. "I'm not sure"**, said when it is less than 50% sure. Per 100 never-practised puzzles:

| | Wrong answers | Right answers | Not sure |
| --- | --- | --- | --- |
| Lab maps, always answering | 33 | 67 | 0 |
| Lab maps, may say it is not sure | 11 | 56 | 33 |
| Lab maps, weights that never saw that kind | 12 | 56 | 32 |
| The run's 11 maps, always answering | 43 | 57 | 0 |
| The run's 11 maps, may say it is not sure | 14 | 39 | 47 |

It gives up some right answers to avoid many more wrong ones. What to do when unsure, such as thinking again or asking for help, was not tried.

**Limits.** One author wrote the judge of truth, read the thoughts and built the checks. The judge agrees with all 1,074 worked examples the packs mark as true (`check.mjs`). The real checks were only on in the test, not during practice. Nothing ran in the browser.
