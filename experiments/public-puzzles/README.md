# Public puzzles: the map and the LLM on the same questions

Asked for by Kiva on 28 December 2026: test on puzzles nobody here wrote, and against the same LLM alone.

## Rules, written down before any result on the test puzzles

- **Puzzles.** bAbI, 20 tasks, test part (Weston and others, 2015, CC BY 3.0), and three kinds of BIG-Bench Hard with three choices or yes and no (Suzgun and others, 2022, MIT). The same number of each kind, picked by seed 7. Long stories stay in.
- **Not new to the maps:** the page has 24 stories from bAbI tasks 2 and 15. Those exact stories are left out, the two tasks are marked as known kinds and counted apart. Our own puzzles about carrying, giving and "every deer is afraid" are also like some bAbI tasks. The wording is not.
- **LLM alone:** Qwen3 1.7B, asked for the answer only, asked to work step by step, or with its own thinking switched on. No examples are shown. It is told when the answer is yes or no, or two directions.
- **Map:** Lifeline with the same LLM, every worked example and the philosophy lessons to start with, practised on the page's own puzzles only. Nothing is learned from the test.
- **Right:** one judge for all (`judge` in `puzzles.mjs`). No answer counts as wrong. Every kind counts the same, also those the map has no way to answer, such as yes or no.
- **Cost:** words written by the LLM (tokens) and requests.
- The LLM may have met these sets in its training. Both are old and widely copied. That can flatter the LLM, alone and inside Lifeline.
- The adapter was tried on the validation part of bAbI only.

## Small run, 28 December 2026

115 test puzzles, five of each kind. Qwen3 1.7B as a 4-bit file (Q4_K_M) on a processor, not in the browser. Two maps a row, on the engine of 2.16. The maps share the LLM's saved replies.

| | All 115 | The 67 whose answer stands in the story | Written by the LLM |
| --- | --- | --- | --- |
| LLM alone, step by step | 63 (55%) | 33 (49%) | 74 tokens a puzzle |
| LLM alone, answer only | 52 (45%) | 30 (45%) | 3 tokens a puzzle |
| Lifeline, story lines all marked as facts | 20 and 19 (17%) | 19 and 18 (28%) | 2.8 requests a puzzle |
| Lifeline, happenings marked as such | 13 and 10 (10%) | 13 and 10 (17%) | 4.3 requests a puzzle |
| Lifeline, happenings marked, also practised on 80 bAbI puzzles for 3 rounds | 8 and 9 (7%) | 8 and 9 (13%) | 3.7 requests a puzzle |
| The map with no LLM, happenings marked, 4 maps, tested on the same 115 | 2 of 460 | 2 of 268 | none |

- **The LLM alone is far ahead** of the map that uses it. With no LLM the map answers next to nothing here.
- **How the lines are marked matters.** A step that states the answer needs a fact, and a story of happenings alone has none. Marking was first picked with no LLM on the validation part, where happenings did better. Marking all lines as facts was tried on the test puzzles after the other result was known, so take that row as a hint, not as proof.
- **The map can't say 48 of the answers:** yes or no, a number, two directions, or a choice from a list. With all lines marked as facts it got one of them right.
- **It fills steps with things that are not so.** On "Sandra went back to the hallway. Where is ...?" it wrote "Sandra has the event and went to the hallway, so the event is in the hallway". No step says to look for the line about the person who was asked for.
- **Practice on public puzzles did not help here.** Right on the 80 practised ones, rounds 1 to 3: 13, 9, 12 and 16, 14, 10. This was only tried with happenings marked, the worse way, so it is not settled.
- Five puzzles a kind say nothing about a single kind. Of all 115, the margin is about 9 points each way for the LLM.
- Qwen3's own long thinking was not run. One reply took more than 900 tokens and 49 seconds here.

## Running it

Outside the repository: `npm i node-llama-cpp`, a GGUF file of Qwen3 1.7B, and a data folder with `babi/test.jsonl` and `babi/valid.jsonl` (each line has passage, question, answer and task, as in the Hugging Face set Muennighoff/babi) and `bbh/` with three JSON files from the BIG-Bench-Hard repository.

```
export LLAMA=<...>/node-llama-cpp/dist/index.js GGUF=<model file> ANSWERS=<file for replies>
node alone.mjs <data> 5 test steps out.json
node map.mjs <data> 2 101 5 test $PWD facts on 2 out.json
```
