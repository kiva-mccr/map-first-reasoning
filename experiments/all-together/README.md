# All parts together, around a map taught by a large LLM

`llm-into-map/` cuts a large LLM's thinking into moves that a map learns. This puts everything this project found useful around that map. The map chooses, and words come from the cheapest place that has them:

1. **The map** picks the next kind of thought.
2. **Its memory** writes it, if it knows a wording that fits.
3. **The tiny LLM** lives between two dots of the map: it reads what the last thought left on the board, and writes the next one. It is asked only when memory has nothing.
4. **The large LLM** teaches, and helps only in practice. In the test it is never asked.

So the large LLM's way of thinking sinks down: first into moves, then into wordings the map can use alone.

| Part | What it does | Why it is here |
|---|---|---|
| Memory first | Two finished thoughts that differ only in their things give a wording with gaps. It is used if it fits the moment in one way, and agreed with the examples it was tried on. | Lifeline asks memory first |
| Look ahead | The map sees which kinds of thought its memory could finish now, and learns how much that says. | New here: what fits says what belongs |
| Read again | Code checks each fact. One that names something from nowhere, puts a thing in two places, or is crossed out with nothing new in its place, is read once more. | `thinking/BETTER.md`, `made-up/` |
| Second thought | An empty thought, or an answer that is not on the board, makes way for the next best kind. | New here |
| Hormones | Good and bad feelings about a kind of step, felt only in moments the map hardly knows. | `self-improving/`, feelings only where unfamiliar |
| Hindsight | After a wrong answer the map changes one step at a time, least sure first, until it comes out right. That step becomes a lesson. | `hindsight/`: a map finds its wrong step better than an LLM does |
| Lifeline | If that fails, the large LLM names the first wrong step and mends it. | `llm-into-map/` |
| Coach | The large LLM thinks through one more story of each kind that keeps failing. The lessons stay only if the map then does better on stories set apart. | `improver/`: a judge outside both |

It also says how sure it is: how often it was right in the practice runs that stumbled about as much. Below half counts as "I'm not sure".

Practice has three rounds. Within a round the map stays as it is. After it the map is made anew from all its lessons: the large LLM's runs and the mended steps. Its own runs that came right only go to its memory for words, because a run can come right with poor thoughts in it.

## In a toy world

Code that thinks correctly plays the large LLM, and a copy that slips in 15% of its thoughts plays the tiny one. 12 small worlds, not the ones it was first built on, 80 test stories each. Two taught stories of each of 3 kinds, and a fourth kind that is only in the test. `node parts-check.mjs 12`

| | Right | Without this part | This part alone |
|---|---|---|---|
| The map without parts | 22% | | |
| **All parts** | **78%** | | |
| Second thought | | 56% | 34% |
| Look ahead | | 67% | 28% |
| Memory first | | 69% | 27% |
| Read again | | 69% | 23% |
| Lifeline | | 69% | 29% |
| Hormones | | 76% | 22% |
| Coach | | 78% | 30% |
| Hindsight | | 78% | 23% |

- Together the parts do far more than the best one alone (34%).
- The first five matter. Coach helps alone, but adds nothing once the rest is on. Hindsight and hormones show no clear effect here. Differences under about 4 points can be luck.
- Memory wrote 70% of the words and saved more than a third of the requests to the tiny LLM (3,900 against 6,300 a world).
- The kind of story nobody practised stays hard: 24% right, against 0% for the map without parts.
- The toy world is kind to this design: its teacher never errs, its sentences repeat, and the parts were built while looking at worlds like these. It shows that the parts work together. It says nothing about real stories.

## A first look with real LLMs

Qwen3.6 35B squeezed to 2 bits taught Qwen3 1.7B, on a slow machine without a graphics card. This tries out the steps. It is far too small to prove anything.

- The large LLM thought through 10 stories one sentence at a time and solved 9, mostly at the first try. Before that it often reasoned right, then went round in circles instead of answering. A finished example and a plain request for the answer fixed that.
- In runs it had not learned from, the map picked the large LLM's move 31 of 44 times.
- Of 7 practice stories the map had 3 right at once, mended 1 itself, and the large LLM mended 2.
- On 12 test stories: tiny LLM alone 5, map without parts 5, all parts 7, all parts but memory 7. At first all parts together got only 1. The map was learning from its own poor thoughts, and a check threw away good facts that were worded another way. Both were found and mended on these same 12 stories, so 7 against 5 says nothing yet.
- The large LLM's sorting gave only 5 rather broad kinds here, and memory knew almost no wordings after so few stories.

## What the real run measures

Written down before it. The same stories as in `llm-into-map/`, shared out anew for practice: 12 rooms of each kind and 3 older puzzles of each kind to learn from, 12 and 3 to try, 6 and 2 for the Coach, 5 and 1 to judge.

- **It succeeds if** all parts together get more of the 80 test rooms right than both the map without parts and the tiny LLM alone, each by at least two standard errors over the rooms, in pairs. The 120 older puzzles are reported apart.
- **Each part that works while answering** is also left out once in the test. Hindsight, Lifeline and Coach work only in practice: switch one off and run again. What was thought before is kept and used again.
- **Whether the thinking sinks down** shows in the share of words from memory, round by round.

Limits known beforehand: one map and one pair of LLMs, so small differences can be luck. Memory needs two alike examples, and the rooms are told in many ways.

## To run it

`npm ci` and `npm run build` once in the repository, for the 3D library. Then `node make.mjs <folder>` writes `all-together.html`. It runs with `start-two-llms.bat` from `../llm-into-map/make.mjs`. What the large LLM thought for the first page is used again here, in the same browser.

`node check.mjs` checks the parts and a whole trial in the toy world. `node ../llm-into-map/check-page.cjs <page>` runs the page with stand-ins.

| File | What it holds |
|---|---|
| `wordings.js` | The memory for words |
| `parts.js` | The other parts, the signs of a moment, how sure it is |
| `all.js` | Practice, Coach and test, in order |
| `toy.mjs`, `parts-check.mjs` | The toy world, and which parts help in it |
| `page.html`, `page.js` | The page |
| `watch.js` | What there is to watch: one story at a time on the 3D map of the main page (`views/`), and what the LLMs are writing. It only reads, so a run goes on in a newer page |
