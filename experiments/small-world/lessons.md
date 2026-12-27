# A look that proves the map wrong brings the missing lesson: rules, written before the first score

In the small world a map finds out that it was wrong, but not what it lacks. This trial adds what happens then (`look.mjs`):

1. **Did it have the lesson?** If what the memory can already work out from the story holds what was seen, the map only chose badly. Nobody is asked.
2. **If not, somebody picks a sentence.** All sentences the map's steps could write about the story that end in what was seen are listed, true or not. One is picked, and becomes a lesson on trial, by the rules the engine has: it counts once it has helped in two other scenes, and it is dropped if it mostly fails.

**Five missing lessons.** "The thing goes where its new owner goes" is missing by itself (*given*). In the other four cases one lesson is taken out of the memory at the start: *carries*, *stays*, *gets* or *follows*. That way the result does not hang on one lesson that we knew about.

**Sides.** Every map practises puzzles, and from round 5 on one thought in four is in the world, as in README.md:

- *nobody helps*
- *asked when stuck or wrong, as today*: in the world the map may ask as Lifeline does now. A pretend LLM, wrong 30% of the time, fills a step the map picked.
- *after a look, picked by luck*: any sentence from the list. This shows what the look and the trial period do without an LLM.
- *after a look, pretend LLM*: the true sentence from the list, but by luck 30% of the time.
- *after a look, real LLM*: Qwen3 1.7B, run last, on fewer maps. It shows the direction only and is not part of the verdict.

**What counts.** 8 maps for each missing lesson, so 40 a side, 12 rounds, on held-back puzzles from a random seed no trial used (7741). The main score is right answers on the pack's puzzles that need the missing lesson.

- *Yes* if *after a look, pretend LLM* beats both *nobody helps* and *asked as today* by more than the 95% margin, and other new stories and other new wording don't fall more than 2 points below *nobody helps*.
- *The LLM matters* if it also beats *picked by luck* by more than the margin. Otherwise the look and the trial period do the work.
- *No* otherwise.

The scripts were tried on one map for each missing lesson, with other scored puzzles (seed 6621), before these rules were written. Its scores were seen, but nothing was changed because of them.

# Results

**By the rules: no.** Asking after a look scores the same as asking the way Lifeline does today, with about an eighth of the questions. 8 maps for each of five missing lessons, 12 rounds, about 3 minutes on four cores (`node lessons.mjs 8 12 5400 7741`, `results/lessons-5400.json`). Right answers in %, with the change against nobody helps:

| | Questions a map | Puzzles that need the lesson | Scenes that need it | Other new stories | Other new wording |
|---|---|---|---|---|---|
| Nobody helps | 0 | 4.4 | 22.2 | 81.2 | 48.1 |
| Asked when stuck or wrong, as today | 148 | 62.5 (+58.1 ±12.6) | 73.4 (+51.2 ±12.2) | 82.3 (+1.1 ±2.0) | 45.9 (-2.2 ±1.6) |
| After a look, picked by luck | 50 | 34.4 (+30.0 ±12.3) | 58.9 (+36.7 ±11.3) | 79.8 (-1.4 ±2.3) | 45.4 (-2.7 ±2.1) |
| After a look, pretend LLM | 19 | 61.3 (+56.9 ±12.9) | 77.1 (+54.9 ±11.0) | 81.8 (+0.5 ±1.8) | 44.5 (-3.6 ±2.0) |

- **Against asking as today:** -1.3 ±10.1 on the puzzles that need the lesson, so not better. New wording also fell by more than the 2 points allowed.
- **Who picks matters:** the pretend LLM beats luck by 26.9 ±13.8. Still, luck and the trial period alone go from 4 to 34%.
- **Most wrong looks are not a missing lesson.** In most of them the map could have worked it out and chose badly.

**With the real Qwen3 1.7B**, 4 maps for each missing lesson, compared on the same 20 maps (`results/lessons-real.json`):

| | Questions a map | Puzzles that need the lesson | Scenes that need it |
|---|---|---|---|
| Nobody helps | 0 | 2.5 | 23.8 |
| Picked by luck | 45 | 31.9 | 62.1 |
| Pretend LLM | 23 | 59.4 | 75.8 |
| Real LLM | 17 | 32.5 | 75.8 |

- **It found the lesson nobody had written.** 18 of 20 maps kept "A gave B to C, C went to D, so B is in D".
- **On the pack's puzzles it is no better than luck** (+0.6 ±13.7), on scenes it is (+13.6 ±12.0). It picked the true sentence in 42 of 72 trials of its own, where luck would get about 12. Its mistakes there are mostly sentences such as "the coin gave the garden to Gus".
- **False lessons slip through** the trial period now and then, such as "A is in B and C is in A, so A has C and went to B": the end is right and the reason is not.

**Worth trying next:** leave out sentences where a thing does what only a person can. The list would be shorter for luck and for the LLM alike.

**Not tried:** the page, larger LLMs, more than one missing lesson at a time.

`lessons.mjs` takes the folder of an `llm.mjs` with `ask(messages, grammar)` as its last argument to run the real LLM. That file and the model stay outside the repository.
