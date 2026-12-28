/* ===== The public test =====
   The map and the LLM alone answer the same puzzles, which nobody here wrote. The sides are the LLM asked for the answer
   only, the LLM asked to work step by step, maps that practised on the page's own puzzles, and maps with the same
   numbers that also practised on public puzzles apart from the test. One judge scores them all, and nothing is learned
   from the test. The puzzles are picked by packs/make-public.mjs. Everything here but run.js and show.js, which queue.js
   names, works without a page, so test/public.mjs can check it. */
const PUBLIC = /*{{packs/public-puzzles.json}}*/;
/*{{src/public/puzzles.js}}*/
/*{{src/public/progress.js}}*/
/*{{src/public/results.js}}*/
