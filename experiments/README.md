# Experiments

Trial scripts, kept as a record of how the findings in [docs/test-results.md](../docs/test-results.md) were made. Most are not maintained, and many point to paths on the machine they were written on or to an engine cut out of a released page.

- `time-left/`: replays saved queues and measures how far the page's time left was from the real time. `make-past.mjs` makes the table of past jobs in `src/past-requests.json`. These scripts run as they are, on files from “Save everything”.
- `self-improving/`: blanks filled from remembered examples, a model asked only when stuck, and a map that proposes fixes to the map. These scripts run as they are.
- `habits/`: habits of thinking from philosophy, taught once at the start as steps with worked examples, and compared with teaching the same in plain steps.
- `by-meaning/`: unfamiliar story lines put into the closest wording the memory knows, by a small checker that runs in a browser. The models it needs stay outside the repository.
- `empty-space/`: hide a step and see whether the gap it leaves in a map of meanings brings it back. It does not. Showing the model puzzles the map fails does, with the 4B. An LLM can also judge whether a new step is true, the small checker cannot.
- `small-world/`: a small world in words, with one way in for every sense. The map answers, then looks, so the world says if it was right. A second trial lets an LLM add a missing lesson when a look proves the map wrong. A third tries a gate that picks what gets in when a lot is going on. A fourth tries two small additions to that gate. A fifth lets the map name something again when it happens again.
- `public-puzzles/`: the map in Lifeline and the same LLM alone on public puzzles nobody here wrote. The LLM alone is far ahead.
- `made-up/`: how often a map writes a false thought, what stops it, and whether it can tell how sure it is. Letting only whole things into a blank helps a little, a small LLM as checker of every thought does harm, and three signs of a thought tell well when to say "I'm not sure".
- `hindsight/`: a map goes back over a wrong thought once the right answer is known, and learns from the mended one. It finds the wrong step itself better than an LLM does. In practice this only speeds learning up; on real questions whose outcome comes later it helps a lot.
- `board/`: thoughts that pass on exact facts, on one board every thought can see, with signs the map reads when it picks a step. Together they help clearly, also with a real LLM, mostly on three kinds of puzzle. Alone each does little.
- `improver/`: a map that improves a map, with no LLM. An improver writes steps for a map that starts blank, and a judge outside both decides. Many thoughts side by side help most. An improver that also changes its own way of thinking gets a little better from restart to restart. With a page that runs it live.
- `split-and-meet/`: the same map may split a question into several lines of thought that meet again: end to end, from both ends, gathered and counted, or moment by moment. It solves kinds of puzzle that one path could not, and routes longer than any it practised. The ways to meet are built in, the map learns when and how to use them. In a second trial (`BUILT.md`) the improving map builds its own ways from small parts. They do as well as the given ones, and far better on new kinds of question.
- `growth/`: repeated runs, going back, growing patterns, and why learning was slow. `v1.7/` holds the checks of 1.7 against 1.6.
- `blame/`: hormone-style blame, the early alarm and comfort.
- `model-v2.1/`: the source of version 2.1, with a language model. Its stored model answers (24 MB) are not in the repository.
