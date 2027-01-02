# Map-First Reasoning

An LLM-enabled system you can watch think. It takes one small step at a time by filling in sentences with blanks. A map that learns from experience picks the next step, and every step is written into a thread you can read. It is a research prototype, called Thought-Map until version 2.13.

**To try it**, download the newest page from [releases](releases) and open it in Chrome. Version 2.25 works with or without a language model: “No model” is a choice in its Model menu. A real model is downloaded the first time, into a folder you choose, and other pages can use that folder too. It needs the page saved to your computer. Versions 1 to 1.7 have no model, 2 and 2.1 always need one.

**To read stories faster** in the setup Relay, on Windows with an NVIDIA card of 6 GB or more: download `start-llm.bat` from [releases](releases) too and double-click it. The first time it downloads about 3.3 GB. It runs Qwen3 4B in [llama.cpp](https://github.com/ggml-org/llama.cpp), outside the browser, until you close its window.

**To run the queue faster** with Qwen3 1.7B, use `start-llm-queue.bat` the same way. It downloads 1.8 GB, and about 0.8 GB more if you never used the other file. Then choose “In a program outside Chrome” in the queue. Run only one of the two at a time.

## What is where

| Folder | What it holds |
| --- | --- |
| `src/` | The page, in parts, with and without a language model: `engine/` thinks and learns, `memory/` holds worked examples, `ui/` draws the page, `queue/` and `plan/` run comparisons. It can be ahead of the newest release. |
| `program/` | The script that runs an LLM outside the browser. `npm run build` makes two start files of it, `dist/start-llm.bat` for Relay and `dist/start-llm-queue.bat` for the queue |
| `views/` | The 3D map (`3d/`), the ways each step could have gone, what keeps the page still, and the browser checks |
| `packs/` | The harder puzzles, the thinking puzzles and the escape rooms, with the scripts that write them |
| `test/` | The tests that need no browser, and the list of those known to fail |
| [docs/how-it-works.md](docs/how-it-works.md) | How the code fits together, and where to change what |
| `docs/test-results.md` | What every version's tests showed |
| `releases/` | Finished pages, never changed afterwards |
| `experiments/` | Trial scripts, kept as a record |

## Build and test

Needs Node 22.

```
npm ci
npm run build      # joins the parts into dist/thought-map.html
npm run format     # lays out the code the same way everywhere
npm test           # the page's own tests that need no model, about a minute on four cores
node test/same.mjs # with the switches of 1.7 or 2.1, it still does exactly what they did
npm test -- swap   # only the tests you name
npm run checks     # every check there is, in Node and in a real browser, about ten minutes on four cores
node test/queue.mjs                                # one part by itself: each other file in test/ works like this
node views/check-setups.cjs dist/thought-map.html  # one part in a real browser: each check-*.cjs in views/ works like this
```

Each file says at its top what it checks. `npm run checks` runs all of them. GitHub runs them once more when a pull request is ready, and leaves out the browser for changes to only `experiments/`, `docs/` or notes. None use a real model. Where a browser check needs a model, a stand-in answers.

A part is put in wherever a file names it, like `/*{{src/engine.js}}*/`.

## The queue

“Let it run by itself” on the page works through a list of questions. Each compares two or three choices of switches on fresh maps, and it can be paused or closed at any time. Its maps and results sit in their own browser storage. New work is pasted in as a plan, which is plain data and is checked first. [src/first-queue.json](src/first-queue.json) is an example, and [src/plan.js](src/plan.js) says what a plan may hold.

## Known failures

Some tests fail on purpose: they are targets that no version has reached yet. They are listed with the reason in [test/known-failures.json](test/known-failures.json) and still run every time. The checks on a pull request fail if any other test fails, and also if a listed one starts to pass, so the list stays true.

## Reuse

This code is public so that anyone can read it and see how the map thinks. It has no license, so please ask before you copy, change or share it. Work by others inside it keeps its own license, listed in [THIRD-PARTY.md](THIRD-PARTY.md).
