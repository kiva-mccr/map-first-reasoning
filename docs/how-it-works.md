# How the code fits together

For whoever changes the code next, a person or an LLM. The rules for a change are in [CLAUDE.md](../CLAUDE.md), and how to build and test is in the [README](../README.md).

## One page, made of parts

`npm run build` joins everything into one HTML file, `dist/thought-map.html`. A part goes in wherever a file names it, as in `/*{{src/engine.js}}*/`. That is plain text put in place, done by `read()` in `parts.mjs`, and it has three effects:

- There are no imports. A file sees every name that was written before it, and some files start inside a function of the file that names them.
- The order in the parent file matters. A constant must come before the first line that runs with it.
- A part can be data. A `.json` file stands where a value would.

`src/page.html` names the largest parts in order. The engine and the tests need no browser, so Node runs the same text: `new Function(read('src/engine.js') + 'return { newMap, solve };')()`.

## What happens to one puzzle

1. `startThread` (`engine/thread.js`) writes the story and the question as the first lines.
2. `options` (`engine/choose.js`) lists the steps that are possible now and how strongly the map pulls to each. With the board on (`SET.board`), a step that did worse under the signs that stand now is held back. A bit of luck is added, and the strongest wins.
3. The blanks of that step are filled: from the puzzle table (Solo), by the LLM (Duo), or from the map's memory, with the LLM only when it is stuck (Lifeline). A total is always worked out by code (`numbers.js`).
4. `hop.js` adds the line to the thread. Steps 2 to 4 repeat until a step gives an answer or the thought has taken all its steps (`mostHops` in `settings.js`).
5. `learn` (`engine/learn.js`) moves the strength of every link and word that was used, by how surprising the result was.
6. Now and then the map grows patterns (`grow.js`), practises on a puzzle it made up (`dream.js`), or is looked at by the coach (`coach.js`).

Relay goes another way, see below.

`solveSteps` in `engine/solve.js` runs all of this. It is a generator that stops at every request, so the same code works at once with the table and slowly with an LLM.

## Relay

Relay does not use the engine above. It has a small map of its own, the one tested in `experiments/thinking/`, and shares only the page with the other setups.

1. The LLM reads the story, three sentences at a time, and writes facts such as "Leila's brother is Omar" (`relay/read.js`). With no LLM, the facts the story was made from are used. With careful reading on (`relay/careful.js`), places that look misread are then read again by themselves.
2. The map puts two facts that share a person together, and works out a new one, until it can answer (`relay/map.js`). It answers before it is told the right answer.
3. From all solved questions it works its steps out again. A step is "when B is the mother of A, and C the brother of B, then...", with how often that held.

What is fixed on purpose:

- It practises on 2 and 3 steps only. Longer questions are marked `held` and never teach it.
- Its map, stories and runs are saved apart (`relay` in the browser's database), so switching setups never touches the other map.
- Its three switches are not in `SWITCH`. So plans, presets and the comparison with 1.7 and 2.1 don't know them. They are in the saved data.
- Careful reading (`HOW.careful`, off to start) knows nothing of families or of the page: which words go together, and which are ever an answer, it takes from the questions solved so far (`toldBy`). So another setup can hand it a story and a way to ask. What the map had been told is taken before the first wait, so that the LLM's pace changes nothing.
- The percentage after a thought is not the map's own sureness. It is how often the map was right when it was about that sure, on questions it had not learned from (`relay/sure.js`).
- The stories of the experiment (CLUTRR) may not be used commercially, so they stay out of this repository. The page's own are put together in `relay/stories.js`. Others can be loaded from a file (`relay/save.js`).

The LLM can run in Chrome or in a program outside it (`src/outside.js`, started by `program/start-llm.ps1`). The queue can use that program too, see below. Fixed on purpose there:

- Chrome is the choice to start with. Saved data records `where` the LLM ran, and replies of the two are remembered apart, because they can word a story differently.
- Outside, up to four parts of stories are read at once (`relay/lanes.js`). The map still learns from the stories one by one and in the same order, so it learns the same as with one at a time.
- A reply that breaks off is an error, never half a reading.
- The program answers only this computer, and of web pages only those opened from a file. Its address is in `src/outside.js` and in the start file, and its name for the LLM in both has to be the id in `src/models.json`.
- One start file runs one LLM: `start-llm.bat` Qwen3 4B for Relay, `start-llm-queue.bat` Qwen3 1.7B for the queue. Both are made of the same script. `STARTS` in `src/outside.js` says which file goes with which LLM.
- Relay and the queue each have a switch for it (`outside` in `ui/state.js`). Runs by hand in the other setups stay in Chrome.
- In the queue, a job whose LLM has no start file runs in Chrome, and so does a speed check, which times Chrome. A job under way starts over when the switch is changed, so it never mixes answers from two copies of an LLM. Finished jobs stay. Results say `outside` under `form`.
- Sentence rules go along as they are: both programs read the same notation.

The 3D map takes Relay's picture as it is (`instead` in `views/3d/join.js`).

## Where things are

| To change | Look in |
| --- | --- |
| A number or rule of the map | `src/engine/settings.js` |
| The steps, their sentences and blanks | `src/engine/steps.js` |
| How numbers are read and sums worked out | `src/engine/numbers.js` |
| How a step is chosen | `src/engine/choose.js`, `strength.js`, `feelings.js` |
| What an answer teaches | `src/engine/learn.js` |
| The board of facts, and the signs read off it | `src/memory/board.js`; what the page shows of it, `src/memory/board-shown.js` and `src/ui/board.js` |
| Starting another chain of thoughts, and what the map knows about its own ends | `src/memory/chains.js` |
| Growing patterns | `src/engine/grow.js` |
| What the LLM is told and how its reply is read | `src/engine/requests.js` |
| When the LLM is asked, notes, lessons | `src/helper.js` |
| Worked examples and how they are recalled | `src/memory/` |
| Which models there are, their size and speed | `src/models.json` |
| The folder that keeps the LLMs, shared with other pages | `src/llm-folder.js`; its line on the page, `src/ui/llms.js` |
| The menus and the presets of 1.7 and 2.1 | `src/ui/switches.js`, `src/page.html` |
| The named setups, such as Lifeline | `src/setups.js` |
| Relay: its map, stories and reading | `src/relay.js`, `src/relay/`; its runs, `src/ui/relay.js`; how stories get read, `src/ui/relay-read.js`; its test, `src/ui/relay-test.js`; what it draws, `src/ui/relay-view.js` |
| The LLM outside Chrome | `src/outside.js`; its start files, `program/start-llm.ps1`; connecting, `src/ui/model.js`; the queue's switch, `src/queue.js` |
| Running, drawing and controls of the page | `src/ui/` |
| The 3D map | `views/`, explained in [views/README.md](../views/README.md) |
| The queue: running, showing, plans | `src/queue/` |
| What a plan may hold, time left, results | `src/plan.js`, `src/plan/` |
| The public test: its puzzles, judge, order and table | `src/public.js`, `src/public/`, `packs/make-public.mjs` |
| The escape rooms | `src/engine/rooms.js`, `packs/make-rooms.mjs`, `packs/rooms/`; the trials, `experiments/rooms/` |
| The tests on the page | `src/tests.js`, `src/tests/` |

## To add something

**A switch.** Put the setting in `SET` (`engine/settings.js`) with the old rule as its value. Add its menu to `page.html` and one line to `SWITCH` in `ui/switches.js`, then its value in all three presets there: the page's own choice under `here`, the old rule under 1.7 and 2.1. If only some setups use it, name it in `STUCK_ONLY`, `MODEL_ONLY` or `TABLE_ONLY`. If it changes how many requests a puzzle takes, name it in `MUCH` or `SLIGHT` in `plan/time-left.js`. Then run `node test/same.mjs`.

**A step.** Add it to `engine/steps.js`, a place on the 2D map in `SPOT` (`ui.js`), its plain wording in `plain.js`, and finished examples for the LLM in `SHOWN` (`engine/requests.js`).

**A model.** Add a line to `models.json`. The web library must know the model by that id. Give a large one a `piece`, so that it reads in short pieces and Windows does not reset the graphics card.

**A use of luck.** Add a number of its own to `LUCK` in `engine/map.js`.

**A test.** One on the page goes in `src/tests.js`, or in `src/tests/table.js` if it needs thousands of puzzles. A file `test/*.mjs` or `views/check-*.cjs` is found by its name.

## What must not change by accident

- **The same seed gives the same map.** All luck comes from `chance(seed, ...)`. An extra call does no harm, but a changed number changes every result.
- **Old maps still open.** `loadMap` reads every version in `READS`. What a map stores is checked on the way in, never trusted.
- **`VERSION` belongs to saved work.** A queue job that is under way starts again if it changes, so it only changes with a release.

## Fixed on purpose

Some lists name steps or words one by one: `stem` in `engine/requests.js`, `CLAIM` in `memory.js`, the wordings in `plain.js`, and lists of steps such as `CROWD`, `CLAUSE`, `SPENT` and `ONWARD`. The wordings the board can read, `CARDS` and `CHANGES` in `memory/board.js` and those for the escape rooms in `memory/chains.js`, are such lists too. The latter count only while `SET.chains` is on, so that the board by itself stays as it was. What was read with them is kept apart (`apart`), because the sides of a queue take turns. They say what those particular steps mean. Making them general would change what the maps learn, so that is an experiment with a switch, not a clean-up.

## Where the time goes

With an LLM, nearly all of it goes to the requests, so fewer or shorter requests are what helps. Without one, it goes to filling the blanks of every possible step, and to trying out patterns on saved puzzles. These keep what they worked out, each for a reason given beside it: `keep` and `keepText` in `engine/words.js`, `askText` in `strength.js`, `lifted` in `learn.js`, and the early stop of `replay` in `grow.js`.

The trials in `experiments/` that swap out exact lines of the engine use its text from release 2.16, through `experiments/engine-2.16.mjs`, so a clean-up does not break them. Those of the escape rooms and of +Relay use 2.24 the same way.
