# An LLM's thinking, learned by a map

Can the way a large LLM goes about a problem be cut into moves, and can a small readable map learn which move comes when? The map then steers, and a tiny LLM only fills in the words.

The stories are the 200 escape rooms (`packs/escape-rooms-1.json`), in their looser wording for LLMs, and the older puzzles (`harder-puzzles-1.json` and `thinking-puzzles-1.json`, 25 kinds). Sums are left out, because in this project code works them out, never an LLM.

1. **Think.** The large LLM goes through a story one sentence at a time. It sees the question, a board of facts, its last thought and that one sentence. So whatever it will need has to be written down, one small thought after the other. Up to three tries a story, and only a run with the right answer is kept.
2. **Sort.** The same LLM names 6 to 12 kinds of thought for all its loose labels, then says for each thought which kind it is. It changes no thought.
3. **Learn.** The map learns which move the large LLM made in which moment. It sees a moment only through signs that code reads off: the move before, whether the sentence is new, whether it meets facts on the board, its wording. "Read the next bit" and "give the answer" are moves too, so the map also decides when to go on and when to stop.
4. **Try and correct.** The map goes through practice stories it has not seen. If the answer is wrong, the large LLM names the first step that went wrong and the thought that belongs there, and the map goes on from that spot. Up to three corrections a story. They teach the map only if the story comes out right.
5. **Test.** The stories marked `held`: 80 rooms, longer or mixed, and 120 older puzzles. Nothing is learned from them.

## What is measured

Written down before any run that counts. Step 1 and step 4 each get their own practice stories, 12 rooms of each of the 3 kinds and 3 older puzzles of each of the 25 kinds.

- **The trial succeeds if** the map after corrections gets more of the 80 test rooms right than both the tiny LLM alone with the whole story, and today's map (46%, the mean over these 80 rooms of its best column in `experiments/rooms/README.md`). More means by at least two standard errors. For the tiny LLM these are taken over the rooms, in pairs.
- **The older puzzles** are reported apart, against the tiny LLM alone. They say whether it also works outside the rooms.
- **What the map itself adds** is its lead over the tiny LLM that also goes one sentence at a time and sees the same kind of finished examples, but picks its moves itself.
- **What corrections add** is the lead of the map after them over the map before them.
- **Whether the map holds the thinking** shows in how often it picks the large LLM's move in runs it has not learned from (every fourth run).
- Right, tempting, another wrong answer, or none. Picking by luck between the right and the tempting answer gives 50%, so a score near that is no sign of thinking.

Limits known beforehand: one map, one order of rooms and one pair of LLMs, so a small lead can be luck. Today's map read the plain wording, which is easier. The signs and the form of a thought were tried out on a few practice rooms.

## To run it

- `node make.mjs <folder>` writes `llm-into-map.html` and `start-two-llms.bat` (Windows, an NVIDIA card, 32 GB of memory, up to 23 GB to download). The page keeps every finished piece in the browser and goes on where it stopped.
- `node check.mjs` runs all steps with a stand-in that thinks correctly about toy stories. `node check-page.cjs <page>` runs the page with stand-ins. Neither says anything about real LLMs.

| File | What it holds |
|---|---|
| `think.js` | One thought at a time: what an LLM sees, how its reply is read, the board |
| `mind.js` | The map: its signs, how it learns, how it goes through a room |
| `ask.js` | Sorting, filling in words, correcting |
| `trial.js` | All steps in order |
| `page.html`, `page.js` | The page |
| `stories.mjs` | The stories, from `packs/` |
| `shared.js` | What this page shares with the one of `all-together/` |
| `start.ps1` | The two LLMs outside the browser |

## Result

Not run yet.
