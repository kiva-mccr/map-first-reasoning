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
