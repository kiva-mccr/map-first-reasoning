# Test results

One entry per version, newest first. The tests use fixed random numbers, so running them again on the same version gives the same results. The changes that came with a version stand below it. Entries above the newest version are waiting for the next one.

## Version 2.25, 2 January 2027

**Escape rooms to practise on, and more than one chain of thoughts.** Two switches for Lifeline, both off to start. With them off, every map thinks as before.

- `Starts another chain` (with the shared board): the second round of `experiments/rooms/FINISH.md`. It is the same as the lab's version word for word, in 4,928 thoughts of two maps.
- `Lessons from escape rooms`: the memory is taught the worked examples of the 120 short rooms. “Practise on” has two new choices with these rooms. The 80 longer and mixed ones are held back, and never teach.
- It did not pass its trial in full, so it is there to look at, not as advice. Five maps each way, with a made-up LLM that helps and is right in 3 of 10 requests: all 60 longer rooms right with both switches, against about 19 with the board and the lessons alone. But usual puzzles told in new stories fell from 83 to 72%, and practised ones from 88 to 86%. Rooms where the key was moved stay mostly wrong.
- Mended: in Lifeline, “Stop” did nothing while the map asked the LLM nothing.
- Not tried: a real LLM in the browser with these switches on.
- New checks: `test/chains.mjs`, `views/check-rooms.cjs`.

## Lab only, 2 January 2027: finishing the chain in the escape rooms

Nothing on the page changed. `experiments/rooms/FINISH.md` has the rules and the numbers. The map may start another chain of thoughts, and learns from which kind of line its answers were right. Without an LLM, longer rooms with locks went from 35 to 100% right and those with an order from 22 to 100%. By the rules it did not pass in full: one mix came out 6.5 points worse, and one group of usual puzzles 7 points worse. On 50 loosely told rooms the LLM reading for the map got 96%, the same LLM alone with four worked examples 42%.

A second round took out what harmed the usual puzzles. The rooms stay at 100%, practised puzzles are 5 points better and other wordings 7. It missed the rules narrowly again: two mixes came out 7 and 8 points worse, which could be luck.

## Lab only, 2 January 2027: the shared board reads the escape rooms

Nothing on the page changed. `experiments/rooms/LOOK.md` has the rules and the numbers. In longer rooms of "where it is now" the map went from 54 to 100% right, without an LLM, once the shared board could read the rooms' lines and the map had 24 steps. The new step "See what is so now" did not pass: it helped there, perhaps by luck, and did harm in a mix. The other kinds did not move. On 40 such rooms told loosely, the LLM reading for the map got 88%, the same LLM alone with worked examples 68%.

## Lab only, 2 January 2027: facts an LLM read feed the thought map

Nothing on the page changed, because the trial did not pass. `experiments/relay-add-on/README.md` has the rules and the numbers. On 364 new family questions the thought map got 51% right, today's Relay 48% (the lead may be luck) and today's Relay with the better reading 55%. The map learned by itself to read a sentence again when two facts clash, and gave fewer wrong answers than today's Relay. On public puzzles a step that sees what is so now took maps with no LLM in the thinking from 0 to 17%, against 75% for the LLM alone.

## Version 2.24, 2 January 2027

**The queue can use an LLM outside Chrome.** A switch, off to start. No rule of any map changed.

- The program runs Qwen3 1.7B in the maker's own 8-bit file. Chrome's copy is a 4-bit one, so the two can answer differently. Their answers are remembered apart, results say which copy wrote them, and a job never mixes the two.
- Tried for real on a processor: the page, opened from a file in Chromium, ran a bit over a minute of each of four jobs with llama.cpp and Qwen3 1.7B: the shared board, filling in only what the story says, hormones with curiosity and Coach, and the public test. Nothing failed.
- The program took all 30 requests of the speed check, and the 94 different sentence rules that the first three of those jobs sent in a short run with a stand-in, the longest 4,305 letters. Reading one took about 0.15 seconds or less.
- The start file's script was run with PowerShell on Linux and the real program, with the downloads already there. Not tried: the new batch file on Windows, and how much faster the queue is on a graphics card.
- New check: `views/check-queue-outside.cjs`.

## Lab only, 2 January 2027: suspicious sentences are read again

Nothing on the page changed. `experiments/thinking/BETTER.md` has the rules and the numbers. Code mends the text, lets the LLM read a sentence again when its facts clash or leave someone out, and drops facts about people who are never mentioned close together. On 350 new questions of 4 to 10 steps the map then gets 62% right instead of 51%, a lead of 11 (7 to 15), for about 40% more LLM calls. New check: `test/misreading.mjs`.

## Version 2.23, 2 January 2027

**Relay can read stories more carefully.** A switch, off to start. With it off, nothing changed.

- It is the reading of `experiments/thinking/BETTER.md`, fitted to the page's own stories, where most links that were missed are told over two sentences (“Bruno is proud of his daughter. Nadia has won the spelling contest twice.”). So two sentences that belong together are read again together. And a word that is never an answer, such as “friend”, doesn't count as having read how two people are related.
- A fact now stays only if its two people share a sentence, or two that belong together.
- On 120 stories of 2 and 3 steps from a long run on a home computer, others than the 240 it was fitted on, with Qwen3 4B on a processor for the second reading: 96% of the true facts found instead of 90%, 4% of the written family facts wrong instead of 16%, and the map of that run right on 69% instead of 53% (78% with the true facts). It asks the LLM again about once in two stories.
- On 140 of the long questions of the trial, all used before, the page's version gets 66% and the old reading 54%. It asks again once a story there.
- The page itself ran 50 stories with careful reading on and the real Qwen3 4B, in Chromium on a processor. The map learned from 95% of their true facts, against 92% in the run at home without it.
- Not tried: a map that learns from careful reading from its first story, and the time it costs on a graphics card.
- New checks: `test/careful.mjs`, and `views/check-careful.cjs` with a stand-in for the LLM that misreads.

## Version 2.22, 2 January 2027

**Relay can use an LLM outside Chrome.** A switch, off to start. No rule of any map changed.

- Why: on one Windows computer with a GTX 1060, Qwen3 4B took 1.2 seconds a story part outside Chrome and 4.2 inside it, timed the same way. Four parts at once came to 0.67 seconds each (`experiments/speed/`). The page itself has not been timed there yet.
- Tried for real on a processor: the page, opened from a file in Chromium 159, connected to llama.cpp with Qwen3 4B, and its map learned from the stories read there. Chromium did not ask for permission. Chrome itself may.
- The start file's script was run with PowerShell on Linux and the real program, with the downloads already there. Not tried: the batch file on Windows.
- A thought that is still playing ends early when the next story has been read, or the page would be slower than the LLM.
- New checks, with a stand-in for the program: `test/outside.mjs` (replies cut off in four ways, the wrong LLM, order) and `views/check-outside.cjs` (four at once, the program ending in the middle of a run, stopping, reloading, the other setups).

## Lab only, 1 January 2027: the LLM copies, the map turns facts round

Nothing on the page changed. `experiments/thinking/SHORT.md` has the rules and the numbers. The LLM writes each fact once, as the sentence says it, and the map learns the other way round and what goes together about one person. On 173 new questions of 4 to 10 steps that gives 42% right, against 45% with today's way, which is too close to call, for 60% less writing. Without that learning the copied facts give 32%. New check: `test/turning.mjs`.

## Version 2.21, 1 January 2027

**A new setup, Relay.** The LLM reads a story into facts, and a map that starts from nothing learns to work out the answer from them. No rule of the other setups changed, and their map is never touched by it.

- It is the map of the trial in `experiments/thinking/`. On that trial's 140 longer questions, with the facts Qwen3 4B read there, the page's map gives the same answer and the same sureness 140 of 140 times, and 49% are right. The comparison with the LLM alone is in the trial's own README.
- The page brings family stories of its own, put together by code, because the trial's stories may not be used commercially. It practises on 2 and 3 steps and is tested on 4 to 10, which never teach it. Scores on these stories can't be compared with the trial's.
- With the facts the stories were made from, so without an LLM: 70% of 105 longer questions right after 300 practice questions. That shows the map learns, not how well an LLM reads.
- Each question is answered before the map is told the answer, so the graph is a fair record. The percentage after a thought is how often the map was right when it was about that sure.
- Two switches, both on to start: it doubts facts that don't fit the others, and it practises by hiding facts.
- Qwen3 4B is added to the list, about 2.3 GB. It reads in pieces of 128 tokens, because on one Windows computer the graphics card was reset while an LLM read long requests. That these pieces help is likely, not shown.
- A real Qwen3 4B, run outside the browser on a processor, read 21 of the page's longer stories with the page's own requests. A map with 300 practice questions then got 9 of 21 right, against 18 of 21 with perfect facts. It found 139 of 147 pairs of people, but about 3 in 10 of the facts it wrote were wrong, mostly turned around ("Henry is the son of Frank" for the father). So reading holds Relay back here too. 21 stories are few.
- Not tried: Qwen3 4B inside the browser on a graphics card. On a software graphics chip the real Qwen3 0.6B loaded in the page and took the request in pieces, but was too slow to finish a story.
- New checks: `test/relay.mjs`, `views/check-relay.cjs`, and one more case in `test/keep.mjs`.

## Version 2.20, 31 December 2026

**The LLMs are kept in a folder you choose.** No rule of thinking or learning changed.

- The first time an LLM is loaded, Chrome asks for a folder. The files go to `<folder>/<maker>/<LLM>/<file>`, as on Hugging Face, so any page that uses the same layout can read them. The comparison page of `experiments/thinking/` does. The checker for reading by meaning goes there too. Small helper files stay in the browser.
- An LLM the browser already holds is moved to the folder the next time it is loaded, without a new download.
- After Chrome restarts it may ask again whether the page may use the folder. Load model and Start both ask. If the folder is gone, they ask for a new one. The page never deletes anything in the folder.
- A browser that can't open folders keeps the LLMs inside itself, as before.
- `node views/check-folder.cjs dist/thought-map.html` checks it with a folder in the browser's private storage and small made-up files, because no script can answer Chrome's folder window.
- The real Qwen3 0.6B was downloaded into such a folder (12 files, 347 MB) on a software graphics chip. A second opening of the page loaded it with no download and took a step, and the comparison page found the same folder. Not tried: Chrome's own folder window, a folder on a real disk, and Windows.

## Version 2.19, 28 December 2026

**One shared board of facts** (`useboard`), for Lifeline only and off to start. With it off nothing in how a map thinks or learns has changed. The trial behind it, with its limits, is `experiments/board/`.

- With it on, what a blank copies must be a whole part of a fact in the thread, letter for letter. The steps that put a new sentence together, such as “it follows that”, are not checked like this. A thought that says how things are now may not rest on something that was over by then. When the map picks a step it looks at a few plain signs, such as "the story goes on from what it could answer", and holds back a step that was right less often under them. The map keeps how each step did under each sign (`signs` in a saved map), and older maps open as before.
- The board is one line under the question. It shows the newest fact and what the map could answer now. A press opens all facts, and a fact leads to the line it came from.
- In the trial, with a real Qwen3 1.7B and 6 maps, right answers on 172 puzzles never practised rose from 65 to 74%. All of that came from 3 of the 27 kinds of puzzle. The question who is the tallest got worse, from 77 to 52%, though that varies a lot between maps, and there was no answer a little more often (0.7 to 3.0%).
- The engine gives the same thoughts as the trial's own: 716 of 716 with the thinking lessons and 518 of 518 without, with sums written as they were then.
- With exact sums, a stand-in for the LLM that gets 3 in 10 replies wrong and 6 new maps, on 172 puzzles that nothing was tuned on: 71 to 80% with the thinking lessons, 53 to 73% without. It asks the LLM a little more often: 0.10 to 0.14 times a puzzle, and 0.73 to 0.85.
- The board reads set wordings only, such as "gave", "picked up", "put down", "went to" and "is in". A story in other words leaves it empty, and a step may find nothing it can copy. When something happens in words it can't read, the page takes away the facts about whoever is named.
- New checks: `test/board.mjs` and `views/check-board.cjs`. A real LLM has not been tried in the browser with this.

## Version 2.18, 28 December 2026

**Every total is worked out by the page** (`sums`), in every setup. The LLM, the memory or the puzzle table only say which numbers go in. On to start, and off with the switches of 1.7 and 2.1, which still match those versions exactly.

- Whole numbers of any size are read, as digits or as words, and the total is written the way the story writes numbers. A sum with no two plain numbers in it, or that ends below zero, is dropped. A joined fact can't bring in a number that neither of its two facts has.
- The memory learns a sum as a sum. Before, one example with a wrong total ("four and two more makes seven") taught that every such total is seven. "Four take away two leaves two" could teach that what is left is what was lost. An older saved map has such lessons drawn again when it is opened.
- With a real Qwen3 1.7B on a processor, on 12 sums made up for this, from "four and two" to "3456 and 789": exact, 12 of 12 right in Duo and in Lifeline. As before, 6 of 12 in Duo and 5 of 12 in Lifeline. These are single steps, not whole puzzles.
- With a stand-in for the LLM that gets 3 in 10 replies wrong, 6 maps, held-back puzzles: 53, 55, 46, 59, 54 and 51% right, against 53, 54, 46, 59, 54 and 51% before. So nothing was lost elsewhere. The page's own sums stay below ten, where the LLM hardly ever adds up wrong.
- The LLM can still copy the wrong number from the story, or give a number other than the total as the answer.
- New checks: `test/sums.mjs` and `views/check-sums.cjs`. A real LLM has not been tried in the browser with this.
- The page also has “Hormones as lines only” described below, which only changes the drawing.

## Version 2.17, 28 December 2026

Two new switches, for Lifeline only and off to start. With both off nothing in how a map thinks or learns has changed. The trial behind them, with its limits, is `experiments/made-up/`. It ran on 172 puzzles the maps never practised.

- **Only fills in what the story says** (`whole`). A blank takes only a whole name, thing, number or clause from the story or an earlier line. With a real Qwen3 1.7B, 11 maps: false thoughts fell from 9.6 to 6.0%, right answers rose by 1.3 points (±0.9). It holds a map back that has no lessons in thinking (2.9 points down).
- **Says how sure it is** (`howsure`). A line under the answer, and the reasons when it is pressed. Below 50% it says that it is not sure and that the answer is only its best guess. The number was off by about 6 points in the trial, and by 10 for a kind of puzzle the weights never saw. It picks no step and teaches the map nothing (`test/sure.mjs`). The best guess still counts in the scores.
- Results of a queue hold, for each fifth of how sure it was, how many answers there were and how many were right (`sure`).
- The engine gives the same thoughts as the trial's own with the story-only rule on: 716 of 716.
- The page also has the public test and the new time left described below. The switches have only been tried with a stand-in for the model, not with a real one.

## Version 2.16 with a public test, 28 December 2026

The page is `releases/map-first-reasoning-v2.16-public.html`. The version number stays 2.16, so a job begun in 2.16 goes on in it. No rule of thinking or learning changed.

- **A new kind of queue job, `public`.** The LLM alone (answering at once, and step by step) and maps with the same LLM take the same test of up to 460 puzzles from bAbI and BIG-Bench Hard, 20 of each of 23 kinds. One judge scores all of them. Half of the maps practise only this project's own puzzles, the other half also practise 200 public ones that are not in the test.
- The rules for scoring are those of the small trial in `experiments/public-puzzles`. Its 115 puzzles are left out of the new test, because the way story lines are marked was chosen after seeing them.
- The column "Answer in the story" counts only the 11 kinds whose answer always stands in the story. A map can say no other.
- `node test/public.mjs` checks the puzzles, the judge, the order and the verdict. `node views/check-public.cjs dist/thought-map.html` runs a small test in a browser with a stand-in for the LLM, also with pauses and the page closed in between, which changed no result. The test has not been run with a real LLM in the page yet.

## Version 2.16 with a new time left, 28 December 2026

The page is `releases/map-first-reasoning-v2.16-time.html`. The version number stays 2.16, so that a job begun in 2.16 goes on in it. Results from the two pages both say 2.16, and they may be put together, because nothing in how a map thinks or learns has changed.

- Before, jobs that wait kept the pace of one laptop, and each part of a job had a usual time. Now the page guesses the requests still to come, from similar past jobs, and multiplies them by the seconds a request takes on this computer. Work whose answers are saved counts as nearly free, and the time spent saving counts too.
- The page shows one time and the time it is likely done by, in place of a range.
- Replayed on three saved queues, each judged with only what the earlier ones could teach (`experiments/time-left/replay.mjs`). The numbers are in `experiments/time-left/README.md`. The method was chosen on these same queues, and the faster computer was simulated, so a run on another computer was the real test. It came the same day, from another computer: off by a factor of 1.24, where the old way was off by 1.84.
- A job begun in the released 2.16 page went on in this one, opened from disk in the same browser, with every puzzle kept.

## Version 2.16, 27 December 2026

No rule of thinking or learning changed.

- **Automatic backups of the queue.** Once a folder is picked in the queue section, the page writes what "Save everything" saves into it: after each finished map, every 30 minutes in between, and when the queue ends or is paused. Backups after a finished map are at least 5 minutes apart. The newest 3 stay, and the page deletes only backups it wrote itself. A backup is written in parts, so a long log is never in memory all at once.
- If Chrome closes the folder to the page, the queue goes on, the page says so, and a copy goes to Downloads, at most every two hours. Start and Allow ask for the folder again.
- It works in the page saved to a computer, not inside a preview, where Chrome allows no folder window. A backup can't be opened to carry on a queue.
- `node views/check-backup.cjs dist/thought-map.html` checks it with a folder in the browser's private storage, because no script can answer Chrome's folder window. Not tried yet: the page opened from disk with a folder picked by hand, and whether Chrome keeps the folder open over a whole night.

## Version 2.15.2, 27 December 2026

No rule of thinking or learning changed.

- **Long queues.** A queue of about 14 hours stopped with "Failed to initialize the grammar matcher". The library that runs the model kept every sentence rule it had prepared, and nearly every request has a rule of its own. That took about 0.17 MB a request, measured in a real browser with the vocabulary of Qwen3, so the 2 GB it can use fills after about 12,000 requests. That queue had made about 11,300. The build now has the library let go of each rule after use: over 1,200 different requests it stayed at 17 MB, against 219 MB before, and preparing a rule took 61 ms instead of 57.
- If that part of the library ever stops again, the page says to reload before pressing Start, because nothing else brings it back.
- `views/check-memory.cjs` prepares 600 different rules and fails if the memory grows. The page's own memory stayed between 17 and 23 MB over 2,800 puzzles of a queue with a stand-in for the model. A queue of many hours with a real model has not been run on this version yet.

## Version 2.15.1, 27 December 2026

No rule of thinking or learning changed. For graphics cards that can't count with half the usual digits (`shader-f16`), such as NVIDIA's GTX 10 series.

- **The form of the model.** The page already gave such cards the larger f32 form of each model. Now saved data and queue results say which form ran (`form`), and answers from one form are never used for the other, because the two can word an answer differently. A comparison never mixes them: if the form changes, a job that isn't finished starts over.
- **When a card can't run it.** If the card seems out of memory, the page says how much the model needs and suggests a smaller one. If the browser offers no graphics chip, it also suggests updating Chrome and the driver, and on Linux the switch at chrome://flags.
- `node views/check-queue.cjs dist/thought-map.html` checks it with a stand-in for the model. The real f32 form of Qwen3 0.6B downloads and loads in the page on a software graphics chip. How well it answers there, and how fast it is on a GTX 10 card, is not measured yet.

## Version 2.15, 27 December 2026

The page for the two changes below. No rule of thinking or learning changed with the switches as they start: `node test/same.mjs` passes all 14, and `npm test` gives the same outcomes as 2.14. The browser checks used a stand-in for the model.

- **Lessons that never helped, on the page.** The switch is for Lifeline and off to start. In plans and saved data it is `idle`, with `keep` or `aside`. With it on, a line counts the lessons set aside, the thread says when the map thinks again with all of them, and a queue's results give the count for each map (`aside`). That second thought now also happens when a puzzle is run step by step or in the queue, not only when whole puzzles are run in a script. `node test/lifeline.mjs` and `views/check-lifeline.cjs` check it.
- **A short queue section.** Until a comparison is in the queue, it keeps no room for scores and curves. `views/check-queue.cjs` checks it.

## Made-up practice puzzles, 27 December 2026

- **Puzzles the map makes up.** The switch is for Lifeline and off to start. In plans and saved data it is `dream`. With it on, after every third practice puzzle the map thinks through one it made by joining two it got right, so about one thought in four is on a made-up puzzle. A line above the thread says so. It starts once the map has got 20 different puzzles right, asks no model, never uses a held-back puzzle, and counts in no score or graph. Saved data lists the made-up puzzles apart from the others (`type: "dream"`), and a queue's results count them (`dreams`).
- With 8 maps a side and a stand-in for the model, on mixes of two kinds of puzzle that the maps never practised: 37% right without it and 100% with it after 2 rounds, 24 and 92% after 4, 6 and 96% after 10. The map makes up those very mixes itself, so **with the switch on, that score no longer shows how a map copes with something new**. Practised puzzles changed by 2 points at most, new stories by 4 and new wordings by 6, mostly down; with 8 maps a side, changes that small may be chance. No real model was tried.
- `node test/made-up.mjs` and `views/check-made-up.cjs` check it. The trials before it: [experiments/self-improving/dream.md](../experiments/self-improving/dream.md).

## Lessons that never help step aside, 27 December 2026

- A switch for Lifeline, `SET.idle`, off to start. With 'aside', our own lessons that never led to a right answer step aside, and come back when the map finds no answer without them.
- With the real Qwen3 1.7B, 4 maps: new puzzles of practised kinds 60 to 72%, kinds never practised 14.8 to 12.5% (about one puzzle of 32 fewer). More in [experiments/self-improving](../experiments/self-improving/pair.md).
- With the switch off nothing changes: `node test/same.mjs` passes, and `npm test` gives the same outcomes. `node test/lifeline.mjs` checks the switch.

## Version 2.14, 27 December 2026

No rule of thinking or learning changed: `node test/same.mjs` passes all 14, and `npm test` gives the same outcomes as 2.13. The browser checks used a stand-in for the model.

- **The best side stands out.** While a queue runs, the best score for each kind of puzzle sits in a coloured box. Scores within one puzzle of the best share it, because a kind has only about 9 to 14 puzzles, and when that is every side there is none. `node test/queue.mjs` and `views/check-queue.cjs` check it.
- **The new name.** The page is now called Map-First Reasoning. Saved maps, queue files, plans and the browser's storage keep their old names inside, so everything saved before still loads.

## Version 2.13, 27 December 2026

The page for the changes below. No rule of thinking or learning changed with the switches as they start: `node test/same.mjs` passes all 14, and `npm test` gives the same outcomes as 2.12. All browser checks used a stand-in for the model, and drawing was in software.

- **Concepts that unify themselves on the page.** The switch is for Lifeline and off to start. In plans and saved data it is `kin`. With it on, a line under the numbers names the words the map has joined, such as "wolf and wolves", and a queue's results list them for each map (`joined`). `node test/concepts.mjs` and `views/check-lifeline.cjs` check it. How the map finds them, and the trials: [experiments/self-improving](../experiments/self-improving/README.md).

## Map and thread in one window, 27 December 2026

- With 3D on, the thread sits in the window of the map, and the picture runs on behind it under a strong shade. In 2D nothing moves from its place.
- The ways a step could have gone are twigs on its line, in 2D and 3D, with a box to turn them off. They replace the Branches view, and the Logic view goes too: pressing a line shows its logic.
- The newest pathway lights up with 1 to 12 pulses, by the share of the pull that step won against its three strongest rivals. Follow turns the map so that the last four steps are easy to see. Zoom moves in on the thought, and lines close to the viewer fade.
- A slider sets how long a step takes when the page plays it back, from 6 to 0.2 seconds, 2.2 to start. With a language model on, the model sets the pace.
- It changes only the drawing and the playback: `node test/same.mjs` passes all 14, and `npm test` gives the same outcomes.
- `node test/camera.mjs` and `node views/check-window.cjs dist/thought-map.html` check it. How much drawing the wire and Follow cost next to a language model on a real graphics chip is not measured yet. The map still rests once they are done.
- While a queue runs, Follow, the wire and the soup's spreading rest, and with a language model the map draws only a few times a second. With a stand-in model and 20 seconds of a queue in view: 3.1 pictures a second with help only when stuck and 3.7 when it fills every blank, against 8.1 and 14.2 in 2.12.

## Hormones as lines only, 28 December 2026

- The flakes in the 3D map are gone. The lines of equal strength stay, in 2D and 3D. In 3D they used to follow the flakes, and now they are worked out straight from the steps that hold the hormone, so they no longer depend on where flakes happened to float.
- It changes only the drawing. `node views/check-rings.cjs dist/thought-map.html` replaces `check-soup.cjs` and checks the lines, the size of names, that nothing is drawn once all stands still, and that the map is drawn at most once for each picture on screen.

## Hormones as a soup of flakes, 27 December 2026

Replaced on 28 December, see above.

- In 3D, small flakes shaped like Voronoi cells float through the map, one colour for each hormone, and rings go around the densest spots. They replace the clouds. There are none without the hormone, their number follows the logarithm of how much there is, and they spread out from the step that gained the most. Half float anywhere, half gather at the steps that hold it.
- In 2D, lines of equal strength go around the steps that hold the most. They replace the glow. Both views now also show comfort, when the map has it apart from blame.
- Lines on the 3D map start at a fifth of their former thickness, in the middle of the slider. A line thinner than a pixel gets paler and stays whole. Names keep the same size on the screen, near and far.
- It changes only the drawing: no switch, no rule of thinking or learning.
- `node views/check-soup.cjs dist/thought-map.html` checks the flakes, the rings, the size of names, that nothing is drawn once all stands still, and that the map is drawn at most once for each picture on screen. How it runs on a real graphics chip is not measured yet; the mock-up with the same soup ran at 60 pictures a second on a laptop.

## Version 2.12, 27 December 2026

The page for the changes below. No rule of thinking or learning changed with the switches as they start: `node test/same.mjs` passes all 14, and `npm test` gives the same outcomes as 2.11. All browser checks used a stand-in for the model.

- **Thinking switches on the page.** "Lessons in thinking" (Lifeline) and the step "Nothing left in the story changes this" (Solo and Lifeline) start off in every setup. In plans and saved data they are `thinking` and `settled`. "Practise on" has the thinking puzzles alone or together with everything, and the queue then also tests on stories of these kinds that never teach. A queue's results say which lessons each map was given (`taught`).
- **The learning graph across a change of puzzles.** Changing the puzzles used to wipe the scores, so a map of 86,800 puzzles showed "No puzzles yet". The earlier scores now stay, with a dotted line at the change, and the trend looks only at the puzzles chosen now. A map loaded from a file brings no scores, and the page says so. `views/check-history.cjs`.
- **Time left.** In the finished 2.11 queue on the laptop a never-practised puzzle took about 1 second, where the page had expected 5 on short stories. The usual costs now follow the timed runs, and the big start has its own.
- **The queue's file.** Its maps came out without what they remember: examples, notes and patterns were empty. They are now written like a map's own file and can be loaded. Files saved by 2.11 or earlier stay as they are.
- **Identical sides.** When all sides got exactly the same puzzles right, the queue says that what differs between them probably never came into play.
- **No graphics chip.** Opened from disk in Chrome, the page now suggests chrome://restart, which fixed it on the laptop.

## Five more ways of thinking in the lessons switch, 27 December 2026

"Lessons in thinking" (`SET.lessons`, still off to start) now also teaches what makes the difference, what they have in common, either way, seen rather than heard, and one thing with two names. The thinking puzzles go from 54 to 99, and those held back from 24 to 44; the earlier ones are unchanged. A map saves which kinds of lesson it was given and how many puzzles it had seen by then (`memory.lessons`). A map from before, which saved only "true", counts as given the first six kinds, and learns the five new ones when the switch is on.

Never practised, no model, 16 maps, eleven kinds of lesson against six: stories of the five new kinds 91 against 13%, new wording 78 against 13%, their mixes 50 against 19%. There is a small price: old wording 52 against 55%, stories of the first six kinds 75 against 77%. The rest is level. Not yet run with a real model. `node test/thinking.mjs` checks the lessons and the saving. Details: [experiments/habits](../experiments/habits/README.md).

## Patterns in the 3D map, 27 December 2026

- Pathways share trunks, and each trunk holds one coloured strand for each of up to six patterns in how the map thinks. The patterns come from a count of which pathways were used for which wording of a question. Thickness follows strength, from hairlines to about eight times as thick. The thought wears the colours of its patterns.
- One new switch, "Patterns in the 3D map". It is on to start, and off with the switches of 1.7 and 2.1. It only counts, and changes no choice and no strength: `node test/same.mjs` passes all 14, and `node test/patterns.mjs` checks that a map learns the same with and without the count. An older map starts from its count for curiosity if it has one, and otherwise shows no patterns until it has practised again.
- On a map of 14,598 puzzles, the patterns explain 66% of how pathways are used, against 25% for shuffled data. The puzzles come in families, so part of this mirrors how they were written.
- Drawing is far lighter: about 90,000 triangles before on that map, and well under a third of that now. How much faster it is on a real graphics chip is not measured yet.
- Fixed: a step that left the map and came straight back lost its dot, as in 2.10 and 2.11.
- `node views/check-patterns.cjs dist/thought-map.html` checks the buttons, pointing, the arrow keys, the dots and the switch.

## Version 2.11, 27 December 2026

The page for the two changes below. No rule of thinking or learning changed with the switches as they start: `node test/same.mjs` passes all 14, and `npm test` gives the same outcomes as 2.10.

## Stages and the test in the queue, 27 December 2026

- After practice the queue said little, and the line over the 3D map showed "5,133 puzzles seen" for a map that had practised 346. That number only sets the luck of a test, which stays as it was. The page and saved files now give the true count, and "Now test puzzle 134 of 173".
- A job shows its stages (practice, the test, puzzles it never practised) with where it is and the time left for each, and the numbers for each side show the running score of the test.
- The guess for never-practised puzzles is higher than for the test, also for a side that hardly asked in practice. With the times of a real run (346 practice puzzles in 317 and 3,406 seconds), it expects about 3 and 10 seconds a new puzzle. How long they really take is not known yet.
- Checked with `node test/queue.mjs` and `node views/check-queue.cjs dist/thought-map.html`, with a stand-in for the model.

## Coach's lessons on the page, 27 December 2026

One new switch, "Coach can ask the model for lessons", for Lifeline with the coach and notes on. It is off to start, in every setup and with the switches of 1.7 and 2.1. On, the coach looks every 10 puzzles instead of 50, and only acts while a puzzle keeps failing. The Coach box says when it asks and counts the lessons. Its calls count for the puzzle it came after, on the graph and in saved data, where `coachCalls` holds them apart. A plan for the queue that turns lessons on without the coach is refused.

`node views/check-lifeline.cjs dist/thought-map.html` checks it with a stand-in model that is nearly always wrong, so there it shows failed sessions only. What lessons do with the real model: `experiments/self-improving/README.md`.

## Version 2.10, 27 December 2026

The page for the three changes below, and the thread in plain words (`node test/plain.mjs`, `node views/check-plain.cjs`). No rule of thinking or learning changed: `node test/same.mjs` passes all 14, and `npm test` gives the same outcomes as 2.9 (19 of 23 pass, 2 known to fail, 2 only recorded). Versions are text from here on, because as a number 2.10 is 2.1. Maps from every older version still open (`node test/versions.mjs`). The whole page has not yet run with a real language model.

## The 3D map changes smoothly, 27 December 2026

- Cause of the jumps: the queue handed the 3D map another map after every puzzle, and the map then started over, steps, view and all. On your own map, pathways changed width at once, steps set off at full speed, and the view caught up in a separate move of half a second.
- Now steps and view glide together and start gently, and pathways and clouds ease to their new strength. Both sides of a queue share one set of places.
- Largest change between two looks, 50 ms or more apart, in 15 seconds of a queue without a model: steps 34 before and 7 after (a pathway is 60 long), view 34 and 3, pathway width 2.43 and 0.92 (the widest is 2.6). Own map, no model: width 1.58 and 0.68. Measured without a graphics chip, and the numbers vary a little from run to run.
- `views/check-smooth.cjs` checks this, and that nothing is drawn once the queue stops. Version 2.9 fails it. The checks for lag and for standing still pass as before.

## The page while the queue runs, 27 December 2026

- The empty space under the 3D map is gone: 166 pixels under the key at 1,366 pixels wide, in both views (measured in a browser before and after; no check for it yet).
- The learning graph shows the queue's newest maps, a line for each side, with model calls and only the kinds of puzzle in the job. Your own map's graph comes back with your map. It changes size once, when Start is pressed, so what is below it moves once. The check now allows that one move and no other.
- The queue's own graph shows the newest map as a bright line and the maps before it as a faint average.
- Time left is a range. Each side has its own cost for the first round, the second, later rounds, the test and new puzzles, and starts from a usual cost for its own set of puzzles. The usual costs come from two Lifeline runs on a laptop (7 to 9 seconds a puzzle on the full set). In one simulated job where a puzzle takes no time or many seconds, the true time left stayed inside the range, give or take 15%, and the words changed about 45 times in 1,640 puzzles. Not yet tried with a real model.

## Two engine switches for the thinking lessons, 27 December 2026

Off to start, and not in the menus yet. `SET.lessons` 'on' teaches a map's memory the worked examples of 54 thinking puzzles (`packs/thinking-puzzles-1.json`, a set of its own, not part of "Everything"). `SET.unused` 'on' adds the step "Nothing left in the story changes [claim]", which a word rule offers and no model writes. `node test/thinking.mjs` checks both: with them off nothing differs, older maps load and learn the lessons once, and a map saved with the step opens where it is off. On puzzles never practised, 16 maps, both on against both off: new kinds 64 against 7%, old mixes 49 against 43%, the rest level. With a real Qwen3 1.7B, hormones off, 4 maps: new kinds 54% with both on, 13% with the step alone, 10% with neither, for 0.4, 3.5 and 4.0 model calls a puzzle; all old kinds 61, 65 and 54%, which four maps are too few to tell apart. Per map: [experiments/habits](../experiments/habits/README.md).

## Trial: habits of thinking from philosophy, 27 December 2026

Not in the page. Eight habits were taught once at the start as steps with worked examples, and scored on puzzles locked before the steps were written (24 maps, hormones on, no model). Six kept habits against today's big start: new kinds of puzzle, never practised, 90 against 23%, and old mixes 42 against 25%, with nothing lost elsewhere. The same reasoning taught in the map's own "it follows" step gets 75% on the new kinds and carries over better to new mixes (55 against 28%, and 61 against 53% in a fairer re-check). "Suppose it" crowded the map and was left out. In a second test the plain lessons plus one habit, "Nothing left in the story changes [claim]", did best on mixes: 58% on new ones and 48% on old ones, against 15 and 40% for today's start, with no loss elsewhere. Details and limits: [experiments/habits](../experiments/habits/README.md).

## Reading a story by meaning, 27 December 2026

One new switch, "Reading the story", for Lifeline only. It starts on "Word for word", and the switches of 1.7 and 2.1 have it there too. On "By meaning", a story line in an unknown wording is put into the closest wording of the practice stories before the map starts to think: "Omar scooped up the ring" is read as "Omar picked up the ring". The page shows both. A small checker (deberta-v3-xsmall-zeroshot-v1.1-all-33, 87 MB, plus its runtime) decides, once for each wording. If it can't be loaded, the page says so, reads word for word, and saved data says that as well.

"The harder ones, in new words" is a new set to practise on: the 117 harder puzzles with 396 story lines reworded. The checker reads 303 of them as they were meant and 5 wrongly, and leaves 88 as they are. It has to judge 141 wordings for that.

`node test/meaning.mjs` checks the rules with a stand-in checker that is never wrong: a map that fills blanks from memory gets 2% of the reworded puzzles right word for word and 87% by meaning. `node views/check-meaning.cjs dist/thought-map.html` checks the page in a browser. The real checker was run inside the page in Chromium on the cloud machine, on one puzzle and with a stand-in for the language model. Not yet run on a laptop. How it was chosen, and what the real Qwen3 1.7B made of it: `experiments/by-meaning/README.md`.

## Version 2.9, 27 December 2026

**Lifeline asks less.** Four switches, only for Lifeline. A new memory starts with the worked examples of every practice puzzle, the ones Solo thinks with. A wrong answer alone is no reason to ask. The model's replies are remembered for a while and used again. A puzzle that was tried four times and is hardly ever right is asked about more, for something different each time and at most six times. All four are Lifeline's usual settings now, and picking the other choice in each gives back 2.8. The numbers are in `experiments/self-improving/README.md`. A map that already has a memory keeps it, so the first switch only shows after Reset, or with a map that has only practised in Solo or Duo.

**A random order.** The usual order already shuffled the puzzles each round, and Reset gives a map with another shuffle, but its name did not say so. It is now called "Random, each once a round". The first puzzle after Reset was always the same one, and is now random too.

**Easy to hard.** A new choice in the Order menu, not the starting one. The levels are the short stories, then the pack's level 2, then its level 3, then everything mixed. A map moves up when each puzzle of the level has come up about twice and at least 16 of the latest 20 first tries were right, or after about four times each. One pick in five is a puzzle from a level it has passed, picked at random, and the order within a level is shuffled each round. The level is saved with the map. In the lab, with a stand-in for the model, easy first asked less in the first round and ended no better or worse than everything mixed (`test/lessons.mjs` tests the rule, not the gain).

Three more switches asked for by Kiva, all off to start. With all off, nothing differs from before.

**Good and bad feelings**, a new choice in the hormone menu. The map's ordinary lessons stay exactly as with hormones off. Beside them each step keeps a record of its own: good when a right answer rested on it, bad where the hope of a right answer fell most. Both fade by half every 200 puzzles, and they steer only on questions tried fewer than 10 times. The new page test "Good and bad feelings" passes (6 maps, no added mistakes): held-back puzzles 64% against 42% off, practised 96% with and without. In that test the older "Blame, lingers" choices reach 72 to 73%. The reason for this one is that it does less harm elsewhere. All of these are lab runs, right answers with feelings against hormones off:

| | New wording | Mixes | Kinds never trained | Practised |
| --- | --- | --- | --- | --- |
| Solo, 16 maps, 5,500 puzzles, with added mistakes | 68 / 48% | 21 / 23% | | 84 / 86% |
| Lifeline, 96 maps, stand-in wrong 35% of the time | +4.5 points | +4 points | -5.5 points | 0 points |
| Duo, Qwen3 0.6B, 7 maps, small sets | | | 37 / 15% | 78 / 76% |

The older choices made Lifeline and Duo worse. Not checked: Lifeline with a real model. The map's views show the bad feelings as before, and do not show the good ones yet.

**Turn mistakes off when it stops improving**, a box beside "Pause", for runs without a model. When the trend line says there is no clear gain any more, the menu "Mistakes in the blanks" goes to "None" and the run goes on. The map's settings and the log say from which puzzle on. With both boxes ticked, the mistakes go first and the pause waits for the next stop. The lab turned them off after about 8,000 puzzles, for about 1,950 more, and compared that with carrying on. That is earlier than the page would, because the trend line waits for at least 80 flat rounds. Points gained, scored without mistakes:

| | Practised | New stories | New wording | Mixes |
| --- | --- | --- | --- | --- |
| With good and bad feelings, 16 maps | +7.2 ± 1.6 | +1.1 ± 1.6 | -0.9 ± 1.4 | +21.4 ± 5.3 |
| Hormones off, 24 maps | +9.2 ± 1.5 | +4.2 ± 1.1 | -8.8 ± 1.6 | +6.4 ± 2.3 |

So without feelings it costs new wording. More mistakes, or more or less luck in choosing steps, did not beat it on practised puzzles.

Checked by `test/feelings.mjs`, and by `views/check-quiet.cjs` in a real browser.

**Curiosity**, a third switch asked for by Kiva, off to start. While practising, a step gets an extra pull where it has hardly been tried for that kind of question: 1 at first, half after one try, a third after two. In tests and on held-back puzzles there is no extra pull.

What the saved maps had left untried: every step had been used many times, but links had not. In Kiva's five Solo maps 399 to 516 of the 648 to 863 links were never used. Nearly all of those cannot happen, because the step has nothing to work with at that point. Of the 266 to 336 links that came up in random walks, 32 to 57 had never been tried and 71 to 129 at most 5 times.

Solo, 72 fresh maps for each setting, 50 rounds with mistakes on 1 step in 10, scored without mistakes. Points gained by curiosity:

| | Hormones off | Good and bad feelings |
| --- | --- | --- |
| Practised puzzles | +1.9 ± 0.9 | +1.8 ± 0.8 |
| Of those, "Liars" (9 puzzles) | +14.8 ± 1.9 | +17.0 ± 2.5 |
| New stories | +1.8 ± 0.8 | +1.6 ± 0.8 |
| New wording | +2.3 ± 1.1 | +2.4 ± 0.7 |
| Mixes (24 puzzles) | -4.4 ± 1.8 | -5.6 ± 3.4 |
| Kinds never trained | -1.8 ± 2.0 | +1.2 ± 1.6 |

So it mainly gets maps out of the "Liars" habit (about 78% to 94%), and it may cost mixes. With blame for every question and no mistakes, 24 maps: mixes +11.7 ± 4.6, new wording +5.6 ± 2.6, "Liars" -4.2 ± 3.7. Being curious only after a wrong answer, or only once a map was flat, did less. More luck did not replace it.

On Kiva's own maps, 20 more rounds, 3 copies each: one with "Liars" at 67% went to 100%, another stayed at 67%, and two were at 100% already.

**In Lifeline it does not help.** Stand-in wrong 35% of the time, 24 maps: hormones off, practised harder puzzles -3.2 ± 2.4, kinds never trained +3.3 ± 2.0, about the same number of calls; with feelings, kinds never trained -9.1 ± 2.0. Not checked with a real model. Checked by `test/curiosity.mjs`.

**Letting steps rest, lab only.** Also asked for by Kiva: every step gets a fair try, and what did not help steps aside. A link, or a whole step, rests once it was tried 20 times over at least 2 kinds of question and helped a right answer at most 5% of the time in each. It wakes for questions tried fewer than 10 times. Solo, 24 fresh maps, 50 rounds, with curiosity on, against today's rules:

| | Links rest | Steps rest |
| --- | --- | --- |
| Practised puzzles | -0.1 ± 2.2 | -2.7 ± 1.9 |
| New wording | +5.3 ± 2.0 | +5.0 ± 1.8 |
| Mixes (24 puzzles) | +18.6 ± 4.2 | +23.5 ± 3.6 |
| Kinds never trained | -0.1 ± 2.7 | +2.5 ± 2.9 |
| Links in use, 210 today | 174 | 150 |

With good and bad feelings practised puzzles fell by 3 points. With blame for every question and no mistakes nearly every score fell. In Lifeline, resting links saved 0.3 calls a puzzle and cost about 4 points. So it is not built in. "Name the goal", "Split the problem" and "Work backwards" helped in none of the 24 maps. None of today's puzzles needs a plan, so this says little about puzzles that would.

## Version 2.8, 27 December 2026

Version 2.7 with +Coach as a box to tick on top of Solo or Lifeline, off to start. The page lists the fixes in use and the latest ones it tried. While the coach weighs a fix, which takes up to a few seconds, the page keeps moving. `views/check-setups.cjs` and `views/check-lifeline.cjs` check it in a real browser, the second with a stand-in for the model. No rule changed, and the numbers below still say that Coach neither harms nor clearly helps.

**The queue's verdict.** With three sides it only compared the best two, so it could say "No clear difference" while one or both clearly beat the third. Now it says that.

**Steps and links.** Under the learning graph's first line the page now shows steps a puzzle (the latest go at each, with the first try) and links in use. Saved scores carry both. They are not folded into one score, because size and cost only count between maps that are equally right.

**Calls in the queue.** In the queue, a side that runs Lifeline shows its model calls a puzzle, on the first round of practice and on the latest. Kiva saw the model used a lot in a plan with new maps and one round each. That is where a map asks most. With a stand-in that always writes something and gets 30% wrong (8 maps, the 48 short stories), calls a puzzle over six rounds went 0.7, 0.2, 0.2, 0.1, 0.1, 0.1 with hormones off, and 1.4, 0.4, 0.2, 0.2, 0.2, 0.2 with "all". Copying the map between puzzles, as the queue does when it saves, changes nothing.

**Hormone settings.** 12 fresh maps each, Solo, 8,650 puzzles, no added mistakes, half of them joining steps. Right answers with learning off:

| | Off | "new" | "all" |
| --- | --- | --- | --- |
| Practised puzzles | 94% | 97% | 98% |
| New stories | 90% | 95% | 95% |
| New wording | 34% | 71% | 69% |
| Mixes (24 puzzles) | 29% | 39% | 67% |

So +Hormones keeps meaning "all". "Liars" often stays near 64%: three of its nine puzzles need the truth-teller's clue, and a habit that skips it is right on the other six. Seen with every setting (7, 4 and 8 of the 12 maps).

## Version 2.7, 26 December 2026

Version 2.6 with Lifeline as a setup that can be picked, and Qwen3 1.7B in the model menu. The other setups do what they did. The page shows why the map thought again, which sentences the model wrote and what was learned from them, and draws the calls to the model per puzzle under the learning graph. In the queue, a side with `fills: 'stuck'` and `steps: 'all'` runs Lifeline. The page's own tests are off for Lifeline, because they only know a model that fills every blank.

Checked in a real browser with a stand-in for the model (`views/check-lifeline.cjs`). Not checked with a real model in the browser.

**The lag during runs.** Kiva saw the page lag whenever it updated. The map used to think for 90 ms at a time, and nothing on the page could move meanwhile. It was then redrawn about 7 times a second, hidden parts included, and the 3D map kept starting new glides. Now the map thinks in turns of 8 ms, and the page is redrawn 2 to 3 times a second. Steps in 3D glide at most once every 6 seconds, and only after a real change. The queue does the same. Learning rules are untouched. Measured with a map of 37,554 puzzles, Solo +Hormones, on a machine without a graphics chip:

| Fast run | Before | Now |
| --- | --- | --- |
| 2D, longest usual wait between frames (95 of 100 are shorter) | 143 ms | 23 ms |
| 3D, the same, without the time a graphics chip would take | 187 ms | 38 ms |
| 2D, puzzles a second | 385 | 690 |
| 3D, puzzles a second, also without that time | 245 | 485 |

Not measured on a real laptop.

## Coach's engine part, 26 December 2026, off to start

A second map proposes fixes to the first, and to itself, in sentences like "[step] keeps failing when [situation], so [change]". A judge it cannot touch keeps a fix only if it helps on kinds of puzzle it was not made from. `node test/coach.mjs` checks that it works as described. It is not yet a clear gain:

6 maps each way, 3,000 puzzles each, Lifeline with a stand-in for the model that is wrong 30% of the time. Change against the same maps without Coach, in points, give or take twice the standard error.

| | Without | Coach | Random fixes, same judge |
| --- | --- | --- | --- |
| Practised puzzles | 72% | +0.2 ±1.7 | +0.6 ±1.2 |
| New stories | 57% | +0.3 ±1.5 | +1.6 ±4.3 |
| New wording | 34% | +1.3 ±3.4 | +2.9 ±3.1 |
| Mixes | 8% | +6.3 ±12.5 | +5.6 ±11.1 |

A map kept about one fix in 3,000 puzzles.

## Lifeline's engine part, 26 December 2026, off to start

The map thinks alone, fills blanks from remembered examples, and asks a model only on a second try, when the first went badly. No page switch turns it on yet, and no test above changed. `node test/lifeline.mjs` checks it with a stand-in for the model that is never wrong: on six kinds of harder puzzle, questions per puzzle fell from 4.1 to 0.2 over four rounds, and right answers rose from 30 to 83%. A real small model is wrong much more often; those numbers are in `experiments/self-improving/README.md`.

## Version 2.6, 26 December 2026

Version 2.5 with a more patient check for when improvement stops, a table of setups to pick from, and one starting switch changed: "New patterns" starts on "None" instead of joining steps that keep winning. The switch stays, and choices already saved in a browser are kept. No rule changed.

**The setups.** The page has a table of named setups: Solo, Solo +Hormones, Duo and Duo +Hormones. Picking one sets the model and the map's switches (+Hormones means "lingers for every question"). It leaves the map, the puzzles, their order and the added mistakes alone. Saved data names the setup, or says "own mix". Lifeline and +Coach are listed but cannot run on this page yet. Checked in a real browser with `views/check-setups.cjs`, without loading a real language model.

**The check.** The one in 2.5 spoke too early on two of Kiva's three long runs without a model. It now needs a flat stretch of at least 80 whole rounds that is also at least half of the run, and it calls a small but real climb "Still improving, but slowly". What it says at the end of a flat stretch is now "No clear gain since about puzzle …", because the climb can start again.

| Kiva's run | In 2.5 it first spoke at | Now | What the map did |
| --- | --- | --- | --- |
| 17,000 puzzles | 8,100 | never | levelled off near 74% |
| 28,200 puzzles | 6,700 | 22,100 | levelled off near 78% from about 6,500 |
| 37,500 puzzles, hormones on | 9,300 | 23,000 | stayed near 83%, then reached about 86% |

So it can still be early: nothing in the third run up to 23,000 showed the later climb. On 20 made-up runs of 34,600 puzzles each, a flat one was noticed after about 15,200 puzzles, one that levels off after about 20,800, and a climb of 1 point every 1,000 was never called stopped. With the 48 short stories a flat run was noticed after about 11,500 puzzles, so with a model on a laptop it will rarely speak.

**Joining.** Why: on Kiva's run of 28,200 puzzles joining made 78 patterns, 34 of them different, and dropped 70. On 4 fresh maps, 134 joins were replayed on every saved puzzle. A new pattern saved about 0.25 steps a puzzle and changed right answers by -0.6 points.

12 fresh maps each way, 40 rounds, mistakes on 1 step in 10. The rows below the first are asked without added mistakes.

| | Joining | Not joining |
| --- | --- | --- |
| Right on the first try, last 10 rounds | 77.4% | 77.1% |
| Practised puzzles | 88.0% | 87.7% |
| New stories | 85.4% | 88.8% |
| New wording | 51.0% | 51.6% |
| Mixes | 12.2% | 18.8% |
| Steps per puzzle | 4.7 | 5.3 |

So joining costs nothing on practised puzzles and saves steps, but it does not raise scores, and it may hurt on new puzzles. The mixes differ by 6.6 points, give or take 3.3.

## Version 2.5, 26 December 2026

Version 2.4.2 plus a trend line on the learning graph, a faster way of reading for models, and the switch "Hormone-style blame", off to start.

The trend line was asked for by Kiva, and so was a check for when improvement stops. Beside the line the page says "Still climbing", "Getting worse" or "No longer improving since about puzzle …, at about …%", or nothing when it cannot tell. The last one needs the newer half of a stretch to be no better than the older half, with enough whole rounds that a gain of 3 points would most likely have shown, and it has to hold for 5 rounds. A tick box, off to start, pauses a long run at that moment. Saved data records each change.

The check, on 40 made-up runs of 17,000 puzzles for each line, with the 173 puzzles:

| True course | Ever said to have stopped | First said, middle run |
| --- | --- | --- |
| Climbs, then levels off by about 5,000 | 40 of 40 | after 10,200 |
| Flat from the start | 40 of 40 | after 5,700 |
| Climbs 2 points every 1,000 | 1 of 40 | |
| Climbs 1 point every 1,000 | 12 of 40 | after 8,800 |

On one long run without a model it was first said after 8,100 puzzles: no better since about 3,500, at about 73%. On a second run of 28,200 puzzles it was first said after 6,700, at about 73%, but the map then climbed again to about 78% and levelled off for good near 8,000. So a flat stretch is not always the end, and a pause there can come too early. With the 48 short stories one round is a rougher measure, so it takes about 5,000 to 9,000 puzzles, which is days with a model on a laptop. It is unproven with "Worst puzzles first", where rounds are not separate measurements.

**The best map.** Also asked for by Kiva. The page keeps a copy of the map with the best score over 5 whole rounds, and one button goes back to it. The map it replaces is kept, so the same button returns to it. Nothing is swapped without a press. On 12 fresh maps, 60 rounds, with mistakes on 1 step in 10, the kept copy got 89.8% of practised puzzles right with no mistakes added, against 86.7% for the last map: 3.1 points more, give or take 2.2. On puzzles never practised it was no better (1.2 points less, give or take 2.1). So the gain is likely but small. Judged over a single round, the kept score was 5.5 points too rosy; over 5 rounds, 1.3.

**The hormone switch.** With it off, nothing differs: all 14 comparisons with 1.7 and 2.1 match, and every older test passes or fails as before. The switch has two "on" settings, taken from the hormone experiments. Both put the blame on the step where the hope of a right answer fell most, instead of on the last step. Some of that blame stays in the step and makes it less tempting elsewhere, fading by half every 200 puzzles. "For new questions" counts it mostly where the map hardly knows the question. "For every question" always counts it in full.

No model: 18 of 22 pass, 2 are known to fail and 2 only record a number. The new test, "Hormone-style blame", passes. It uses 6 maps, no made-up mistakes and no joined patterns.

| Right answers | Off | For new questions | For every question |
| --- | --- | --- | --- |
| Practised | 96% | 99% | 98% |
| Held back: new wording and mixes | 42% | 71% | 74% |

The gain is smaller with the page's starting switches, which also join steps into patterns. 12 fresh maps, 15 rounds:

| Right answers | Off | For new questions | For every question |
| --- | --- | --- | --- |
| No mistakes: harder puzzles | 91% | 95% | 94% |
| No mistakes: new wording | 32% | 55% | 71% |
| No mistakes: mixes | 42% | 36% | 71% |
| No mistakes: left out for a while | 98% | 99% | 95% |
| Mistakes on 1 step in 10: harder puzzles | 84% | 89% | 86% |
| Mistakes on 1 step in 10: mixes | 30% | 51% | 60% |

With a real model it hurts what the map already practised, so it stays off to start. From the hormone experiments: Qwen3 0.6B, the engine of 2.1 without fading and with a quarter of the luck, 4 maps each, 10 passes. The sets are small, so single scores can move by several points.

| Right answers with a model | Off | For new questions | For every question | Model alone |
| --- | --- | --- | --- | --- |
| Practised, 32 puzzles | 73% | 59% | 65% | 72% |
| New stories, 16 | 55% | 45% | 50% | 50% |
| Trained, then left out, 8 | 78% | 56% | 34% | 88% |
| A new kind, 12 | 15% | 48% | 48% | 75% |
| Steps per puzzle | 3.7 | 6.5 | 7.1 | |

Why it hurts is not tested.

With the switch on, a saved map is about twice as large, up to about 1.3 MB.

Version 2.5 also adds the switch "Reading the examples". "Once, then remembered" is the faster way of reading that was mended in 2.4.2. With a model it is on to start. The rules of 1.7 and 2.1 have it on "Every time". It does nothing without a model. Saved data records which way was really used.

The four-round speed check passed on a laptop with version 2.4.2: Qwen3 0.6B, 30 real requests a round.

| | Result |
| --- | --- |
| Middle request, read every time | 2.6 s |
| Middle request, remembered | 1.7 s |
| Answers that change between reading from scratch and from memory | 0 of 30 |
| Answers worded differently from reading every time | 1 of 30 |

So it is about 1.6 times as fast, and what was asked before does not change an answer. The two ways are stored apart. If a speed check ever finds that remembering changes an answer, fails or is no faster on a computer, the page stops using it there. Checked in Chrome with a stand-in for the model: the switch, the older rules, what saved data says, and the queue. A whole comparison with a real model has not been run with it yet.

The 3D map is lighter. It used to be drawn without pause, even when nothing changed or it was scrolled out of view, and every pathway was a drawing of its own. Now it is drawn only while something moves. Measured on a machine without a graphics chip, after about 2,000 puzzles:

| 3D map | Before | Now |
| --- | --- | --- |
| New map, nothing happening | 61 frames a second | 0 |
| Out of view | 13 frames a second | 0 |
| While the model writes a sentence | drawn all the time | 0, the ring still moves |
| Separate drawings per frame | about 525 | about 115 |

The look, the places of the steps and what the map learns are the same. How much faster it feels with the real model on a laptop has not been measured.

## Version 2.4.2, 26 December 2026

Version 2.4.1 with the faster way of reading mended. The engine is the same, so the results of 2.3 below still stand.

The speed check ran on a laptop with version 2.4: Qwen3 0.6B, built-in graphics, 30 real requests a round.

| Round | All 30 requests | Middle request | Answers unlike today's |
| --- | --- | --- | --- |
| As today | 87 s | 2.6 s | |
| Remembering, first time | 56 s | 1.5 s | 0 |
| Remembering, second time | 44 s | 1.4 s | 1 |

The one that changed was the only "Join two facts" request. The first two rounds read it in one go, the third read it in two parts, the finished examples and then the rest. The 21 requests read in two parts in both remembering rounds matched today's every time. So the likely cause is rounding, which tips a close call. The fault was that the first request of a step was read one way and later ones another. Now the examples are always read as a part of their own, so what was asked before no longer matters. A few answers can still differ from those of earlier versions, so the two are stored apart.

The new speed check compares today's way with itself, and reading in two parts from scratch with reading from memory. The faster way is used only if the last two agree on all 30. A speed check now goes ahead of jobs that are waiting, and a comparison never mixes the two ways. Not yet run on a real model.

## Version 2.4.1, 26 December 2026

Version 2.4 plus "Reset everything" at the bottom of the page, asked for by Kiva. It clears what this page and versions 2 to 2.4 saved in the browser, after asking once, and keeps the downloaded model. The engine is the same, so a queue begun in 2.4 carries on.

## Version 2.4, 26 December 2026

Version 2.3 plus a queue, asked for by Kiva: one button works through a list of questions, each comparing two or three choices of switches. No learning rule changed, and the starting switches are those of 2.3, so the results of 2.3 below still stand. Two choices are new and start off: "5 of the first 9" steps, without the four that crowded a real model, and "Worst first, with rests".

In Chrome with a stand-in for the model, a queue that was paused, reloaded and given a model that broke gave exactly the same results as one that ran straight through, and the person's own map and switches came back unchanged. Not run with a real model. The first queue's time, about 29 hours, is a guess from the 36 to 46 seconds a puzzle seen on a laptop.

Fixed: since 2.3, a reload did not put the saved switches back.

## Version 2.3, 26 December 2026

Version 2.2 plus one switch, "Running out of steps", chosen by Kiva. When a thought uses its 12 steps without answering, each step it took now gets a quarter of the blame. Before, it taught the map nothing, so the map could repeat the same dead end. "Teaches nothing" brings the old rule back, and the switches of 1.7 and 2.1 use it. With a model, practice now starts on "All puzzles in turn" instead of worst first.

No model: 17 of 19 pass, and 2 only record a number.

| Test | 2.2 | 2.3 |
| --- | --- | --- |
| Running out of steps (new), per 100 first tries | 11.1 | 1.6 |
| Harder puzzles, last pass | 82% | 88% |
| Learning, last pass | 74% | 77% |
| Never practised: new stories, new wording, mixes | 81, 40, 33% | **Fail.** 86, 40, 21% |
| Growing patterns: taught only, growing | 86, 89% | **Now fails.** 92, 92% |
| Going back: one try, going back, starting again | 69, 76, 75% | 70, 78, 79% |
| Repeated runs: once, third if needed, always three | 48, 57, 57% | 43, 70, 64% |
| Left out: never fading, when similar, as in 1.6 | 89, 91, 37% | 96, 85, 37% |

Growing patterns fails because taught maps now waste fewer steps by themselves: 4.9 a puzzle, down from 5.4. Joining saves only 2% more, and the mark asks for 5%. Mixes fell from 33% to 21%.

With added mistakes the gain in right answers is small: on 12 other maps, right first tries were 72% against 70%, which could be chance. Not run with a real model.

## Version 2.2, 26 December 2026

One page for both lines, chosen by Kiva: the Model menu has "No model" (the puzzle table fills the blanks) beside the real models. Rules, puzzles, switches, views, tests and saved data are shared. "All switches as in" sets the rules of 1.7 or 2.1. The learning graph gains a point after every puzzle, over each puzzle's latest first try. The tests show progress and time left.

No model, in Chrome on the cloud machine, starting switches, no added mistakes unless the test says so: 17 of 18 pass (2 more only record a number, and Baseline needs a model). About 4 to 5 minutes.

| Test | Result |
| --- | --- |
| Learning (48 short stories) | 43% to 74% |
| Harder puzzles | 45% to 82% |
| Never practised | **Fail.** New stories 81%, new wording 40%, mixes 33% (mark: each above 50%) |
| Fresh stories, reworded (recorded) | 73%, 0% |
| Repeated runs | 48% once, 57% third if needed, 57% always three |
| Going back | 69% one try, 76% going back, 75% starting again |
| Growing patterns | 86% taught only, 89% growing |
| Left out for a while | 89% never fading, 91% when similar, 37% as in 1.6 |

Same as before: with the switches of 1.7, 8 runs of 692 threads are identical to 1.7. With those of 2.1, 6 runs of 240 threads are identical to 2.1, and so are 151 puzzles played on the two pages in Chrome. Those runs used stored Qwen3 0.6B answers, with made-up stand-ins where none was stored.

Names in the question are left out when learning, as in 2.1. Without a model, 12 maps: harder puzzles 82.5% against 86.8% with names kept, short stories 82% against 72%.

**Not run:** a real model on this page. With one, the tests' scores, the pace and the time left are all untested. No real model has filled the 15 newer steps.

Files: versions/thought-map-v2.2.html, parts and check scripts in shared-page/.

## Version 1.7, 26 December 2026

Version 1.6 plus two switches, chosen by Kiva: when old habits fade (never, only in similar situations, or after every puzzle as in 1.6) and how much luck counts (a quarter, half or all of the old amount). It starts on never and a quarter. The saved map now lists every setting it practised under, and the puzzle count where each began. Set to the old rules, it matches 1.6 word for word on 1,384 threads, with 1.6's extras off and on. Checked in desktop Chrome on the cloud machine, not yet on a laptop.

15 of 17 tests pass (1.6: 13 of 16). The tests run without added mistakes unless they say so.

| | Test | Result |
| --- | --- | --- |
| Pass | Harder puzzles | 87% after 15 rounds. Version 1.6: 59%. First version to pass. Easy ones 95%. |
| Pass | Left out for a while (new) | After 8 rounds without them: never fading 96%, similar only 80%, as in 1.6 43%. Mark written after trials on other maps. |
| Pass | Change of rules | 63% just after, 100% by the tenth round. |
| Pass | Growing patterns | 90% taught only, 92% growing, steps 5.3 to 4.9. |
| Pass | Going back | One try 66%, going back 76%, starting again 75%. |
| **Fail** | Never practised | New stories 82% (1.6: 55%), new wording 34%, mixes 29%. |
| **Fail** | Repeated runs | Once 35%, third if needed 58%, always three 66%. The mark was within 2 points of always three. |

The other 10 pass.

### Where the new rules lose

With made-up mistakes in about 1 step in 10, on maps not used before, steps run twice with a third on disagreement:

| Rules | All 173 puzzles, 15 rounds, 12 maps | Only the 56 easy ones, 10 rounds, 24 maps |
| --- | --- | --- |
| As in 1.6 | 51% | 68% |
| Never fade, a quarter of the luck | 70% | 49% |
| Similar only, a quarter of the luck | 74% | 56% |

So the new rules are clearly better on everything together, but worse on the small easy set once blanks can be wrong. The likely reason, not tested: a short round never gave habits time to fade, and with less luck a map is slower to leave a route that a mistake taught it.

## Why learning is slow, without a language model, 26 December 2026

Version 1.5 rules, no mistakes added, 173 practice puzzles. Scripts: growth-lab/slow-learning/. Nothing here is built into a version.

**Main cause: the map forgets.** Every link and question-word strength fades by 1% after every puzzle. That was set when a round was 42 puzzles. A round is now 173, so a strength that isn't used keeps about 18% of itself by the next round. The luck rule then sees weak strengths and allows more luck. In the last of 30 passes, 93% of wrong threads had at least one step where luck beat the step the map rated highest.

12 fresh maps, 15 passes, usual error 1 to 2 points (up to 5 on "left out"):

| Rule | Harder | Easy | New stories | New wording | Mixes | Left out for 8 passes: before, after |
| --- | --- | --- | --- | --- | --- | --- |
| As in 1.5 | 59% | 85% | 58% | 38% | 21% | 62%, 40% |
| A tenth of the fading | 77% | 94% | 75% | 38% | 27% | 79%, 37% |
| No fading | 77% | 92% | 78% | 42% | 26% | 83%, 82% |
| Half the luck | 72% | 91% | 66% | 45% | 33% | 67%, 31% |
| A quarter of the luck | 78% | 95% | 66% | 43% | 33% | 80%, 26% |
| No fading, half the luck | 83% | 96% | 80% | 39% | 29% | 92%, 87% |
| No fading, a quarter of the luck | 89% | 90% | 84% | 38% | 34% | 100%, 98% |

All of them recover when the meaning of a question is reversed (99 to 100% by the tenth pass).

After a wrong answer, the next try at that puzzle is wrong 63% of the time, but by exactly the same route only 5% of those times. It mostly wanders rather than repeating itself. The fixes do not change the 63%, partly because the puzzles still failing are the hard ones.

Over 30 passes, all practice puzzles, 8 other maps: as in 1.5 69%, no fading 85%, no fading and a quarter of the luck 92%. With mistakes added to about 1 step in 10: 45%, 55%, 61%.

Other suspects, 8 maps, harder puzzles, against 57% as is: four rarely useful steps taken out 56%, full blame for early steps 33%, no blame 49%, map told the kind of puzzle 56%, each kind practised alone 79%.

### Kiva's idea: fade only in similar situations

When a step wins, the other steps that were possible at that same point fade by 10%, instead of everything fading by 1% after every puzzle. "Words only" fades just the pull of this question's words towards those steps, and leaves the links between steps alone. 10% was the best of three speeds on 8 other maps. 16 fresh maps, 15 rounds, no mistakes added, usual error 1 to 2 points (2 to 5 on "left out", up to 8 on "reversed").

| Rule | Harder | Easy | New stories | Left out for 8 rounds: before, after | Second round after a question's meaning is reversed |
| --- | --- | --- | --- | --- | --- |
| Today | 56% | 85% | 57% | 64%, 36% | 99% |
| No fading | 75% | 93% | 73% | 80%, 77% | 85% |
| Similar only | 83% | 93% | 80% | 79%, 64% | 99% |
| Similar only, words only | 80% | 93% | 80% | 83%, 74% | 96% |
| No fading, a quarter of the luck | 89% | 89% | 83% | 98%, 95% | 84% |
| Similar only, a quarter of the luck | 91% | 93% | 86% | 91%, 60% | 98% |
| Similar only, words only, a quarter of the luck | 91% | 92% | 82% | 95%, 82% | 94% |

With today's luck the idea beats no fading on harder puzzles and new stories (5 to 8 points, error about 2). With a quarter of the luck those are about level, and it forgets more. The likely reason, not tested, is that "similar" is loose: different kinds of question share words such as "which", so they still wear each other down.

## Version 1.6, 26 December 2026

Version 1.5 plus two mechanisms, each with a switch. Repeated runs ("diffusion"): a step runs twice, a third time if the two disagree, and a wrong answer in practice sends the map back to its shakiest step. Growing patterns ("densification"): join, split, specialise and drop, at most 14 of a map's own, each new one kept only if replayed puzzles do better or as well in fewer steps. With every switch off, it matches 1.5 word for word on 1,384 threads. Blame for early steps is a quarter throughout.

The hop table never errs, so slips are added on purpose to about 1 in 10 of the steps that can go wrong. How they divide is a guess: some random, some repeated every time. All numbers are simulated. No language model was used.

Page tests in desktop Chromium: 13 of 16 pass. A run of all 16 also failed Fair puzzles because of a bug, since fixed; that test was then re-run and passes. The marks of the three new tests were set after the first trials.

| Result | Test | Detail |
| --- | --- | --- |
| Pass | First eleven tests of 1.5 | Same numbers as 1.5. |
| **Fail** | Harder puzzles | 59% after 15 passes, as in 1.5. Runs with both mechanisms off. |
| **Fail** | Never practised | 55%, 42%, 20%, as in 1.5. Runs with both mechanisms off. |
| **Fail** | Repeated runs | Once 38%. Third if needed 59%. Always three 65%. The mark was within 2 points of always three. On 60 maps: 43%, 64%, 67%, with 7.4, 10.5 and 13.4 runs per puzzle. |
| Pass | Going back | One try 47%. Going back 63%. Starting again 62%, with more runs. |
| Pass | Growing patterns | 72% against 68%, 5.2 steps per puzzle against 5.7. Only 4 maps. |

**Outside the page.** 15 passes on 173 puzzles, 12 maps a row, usual error 1 to 2 points. "New stories" are held-back puzzles. Rows compare only within a table.

Repeated runs, slips added:

| Each step runs | Harder | Easy | New stories | Runs per puzzle |
| --- | --- | --- | --- | --- |
| Once | 45% | 51% | 50% | 6.9 |
| Twice, third if they disagree | 47% | 61% | 52% | 13.5 |
| Always three | 44% | 61% | 49% | 18.7 |
| Three where the map is unsure (the brief's idea) | 45% | 56% | 50% | 17.6 |
| Slips nearly always the same: once | 46% | 47% | 51% | 7.1 |
| Slips nearly always the same: third if needed | 46% | 53% | 50% | 13.6 |

Second set of 12 maps, repeats only where a step was recently wrong on that question: easy 50% and 9.6 runs, against 46% and 7.4 for once, 60% and 13.5 for third if needed. Harder stayed at 45 to 46%.

After a wrong answer on new stories, told it was wrong: one try 52%, going back 67% with 17.1 runs, starting again 65% with 20.8.

Growing patterns, no slips:

| Allowed | Harder | Easy | New stories | Mixes | Steps per puzzle |
| --- | --- | --- | --- | --- | --- |
| Taught only | 58% | 87% | 56% | 31% | 5.7 |
| Join | 58% | 92% | 60% | 33% | 5.1 |
| Split | 54% | 84% | 55% | 15% | 5.6 |
| Specialise | 56% | 86% | 58% | 31% | 5.7 |
| All | 52% | 86% | 52% | 19% | 5.3 |
| All, no replay check | 46% | 85% | 45% | 19% | 5.3 |

A second set of 12 maps: joining gave harder 56% against 60%, easy 91% against 86%. So the gain on easy puzzles and in steps repeats, and there is none on harder ones. With slips added, joining lowered the harder puzzles from 45% to 42%.

Splitting only steps that lose at least 3 times in 10: harder 54% against 60% with the same replay check. With a stricter check (6 points better) hardly any split was kept, and scores matched taught only. The page uses the stricter check.

## Version 1.5, 26 December 2026

The same puzzles as 1.4. When an answer is wrong, the last step takes full blame and the steps before it take a quarter. A menu switches this to half or full; full is the rule of 1.4. Run by Claude outside the page, using the page's own test code. The page itself was opened in desktop Chromium without errors, and loads Kiva's version 1.2 map. 11 of 13 pass.

| Result | Test | Detail |
| --- | --- | --- |
| Pass | Learning | Right answers went from 54% to 95% (100% in 1.4). |
| Pass | Two questions | Who ran away 99%. Who chased 100%. Question ignored 50%. |
| Pass | Long run | Maps ending below half: 0 of 12 now, 9 of 12 the old way. |
| Pass | Repeat mistakes | 2.9 per map on average, against 87.0 without the count. |
| Pass | Change of rules | Before 100%. Just after 68%. Tenth pass 100%. |
| Pass | Order swap | 7 of 7 pairs swapped both. |
| Pass | Route edit | 56 of 56 as predicted. |
| Pass | Map swap | Own map 100% and 100%, the other 41% and 16%. |
| Pass | Noise | Quiet once trusted 96%. Same everywhere 79%. None 89%. First rule 48%. |
| Pass | Traceability | 865 threads. 10,220 copied fillers, all traced. |
| Pass | Fair puzzles | Right by luck 17%. |
| **Fail** | Harder puzzles | 32% on the first pass, 59% after 15 (34% in 1.4). The mark is 75%. The easy ones ended at 87% (96% in 1.4). |
| **Fail** | Never practised | New stories 55%. New wording 42%. Mixes 20%. The mark is 50% for each. |

**New wording, looked into.** Tried on the held-back questions: giving words the map has never met no vote. It made no real difference (40% against 42%, 12 maps). The likely reason is that the map knows question words only by experience, so it cannot tell that "Why did this come about?" asks the same as "What set it all off?". Noticing that needs the language model.

## Version 1.4, 26 December 2026

Run by Claude in desktop Chromium. 11 of 13 pass. The ten older tests run on the 56 easy puzzles, except Traceability, which now covers the harder ones too. The learning rules are the same as in 1.3. The numbers can differ a little from 1.3 because a step may now be used again on a different line.

| Result | Test | Detail |
| --- | --- | --- |
| Pass | Learning | Right answers went from 57% to 100%. |
| Pass | Two questions | Who ran away 100%. Who chased 100%. Question ignored 46%. |
| Pass | Long run | Maps ending below half: 0 of 12 now, 6 of 12 the old way. |
| Pass | Repeat mistakes | 0.3 per map on average, against 50.8 without the count. |
| Pass | Change of rules | Before 100%. Just after 79%. Tenth pass 100%. |
| Pass | Order swap | 7 of 7 pairs swapped both. |
| Pass | Route edit | 56 of 56 as predicted. |
| Pass | Map swap | Own map 100% and 100%, the other 46% and 19%. |
| Pass | Noise | Quiet once trusted 99%. Same everywhere 95%. None 100%. First rule 49%. |
| Pass | Traceability | 865 threads. 8,450 copied fillers, all traced. |
| Pass | Fair puzzles | All 245 harder puzzles can come out right and can come out wrong. Right by luck 17%. |
| **Fail** | Harder puzzles | 26% on the first pass, 34% after 15. The mark is 75%. The easy ones ended at 96%. |
| **Fail** | Never practised | New stories 31%. New wording 29%. Mixes 9%. The mark is 50% for each. |

**Why the harder ones fail.** For every kind of puzzle there is a fixed set of "after this step, do that one" habits that gets all of them right, so the map can hold the answer. What it lacks is a way to learn it: one wrong answer weakens every step the answer rested on, good ones included, and long routes are wrong often.

**Tried outside the page, not in 1.4.** 12 maps, 15 passes on all 173 practice puzzles. The last step takes full blame for a wrong answer and earlier steps take a share.

| Share of blame for earlier steps | Harder | Easy | New stories | New wording | Mixes |
| --- | --- | --- | --- | --- | --- |
| All of it (1.3 and 1.4) | 35% | 94% | 34% | 26% | 12% |
| Half | 47% | 95% | 46% | 32% | 18% |
| A quarter | 61% | 87% | 59% | 36% | 30% |
| None | 56% | 60% | 59% | 35% | 41% |

## Version 2.1, 26 December 2026

Version 2 with one change: words in the question that also stand in the story, such as names, are ignored when the map learns from a question. Kiva confirmed the rule on 26 December 2026. Version 2 is kept as it was. Same models, puzzles and pass marks as version 2.

**It still fails the main test: the map does not beat the model alone.**

| Test | Qwen3 0.6B | Llama 3.2 1B |
| --- | --- | --- |
| Baseline | **Fail.** 61% against 75% (version 2: 66%) | **Fail.** 66% against 71% (version 2: 55%) |
| Learning (at least 10 points) | **Fail.** 52% to 61% (version 2 passed). It was 74% at pass 4 | Pass. 46% to 66% |
| Fresh stories | **Fail.** 56% against 58% (version 2: 29%) | **Fail.** 52% against 62% (version 2: 38%) |
| Order swap | Pass. 8 of 8 (version 2: 5) | Pass. 8 of 8 (version 2: 7) |
| Filler rule | Pass | Pass |
| Reworded input (recorded) | "pursued" 0%, "ran after" 0% | 0%, 0% |
| Route edit | **Fail.** 47 of 48 as predicted (version 2: 48) | **Fail.** 47 of 48 as predicted (version 2: 48) |
| Map swap | Pass. Who chased 54% against 33%, two facts 75% against 42% | **Fail.** Who chased 13% against 17%, two facts 88% against 33% |

**Route edit.** In the Qwen3 miss, the predicted next step would have repeated a line already in the thread, so it was dropped and the next one ran. The forecast does not allow for that. The test was left as it is, so it counts as a fail. The Llama miss has the same cause.

**Map swap with Llama.** Llama gets "who did the chasing" wrong on almost any route, so there is little for a map to learn there.

**Third map, Qwen3 0.6B, kept-aside puzzles** at passes 5 and 6: version 2 rule 33% and 42%, version 2.1 rule 42% and 63%. Averaged over all three maps at those passes: 33% against 54%. The model alone gets 58%.

**The page.** Checked in desktop Chromium with a stand-in for the model. Not yet run with a real model in a browser.

## Version 2, 26 December 2026

The first version with a language model. 48 puzzles to practise, 24 kept aside. Run on the cloud machine's processor with compressed copies of the models that differ from the browser's, so a laptop's numbers may differ a little. Two maps per model, five passes; map swap uses three pairs.

| Test | Qwen3 0.6B | Llama 3.2 1B |
| --- | --- | --- |
| Baseline (map at least 10 points above the model alone) | **Fail.** 66% against 75% | **Fail.** 55% against 71% |
| Learning | Pass. 48% to 66% | Pass. 43% to 55% |
| Fresh stories (added by Claude, not in the brief) | **Fail.** 29% against 58% | **Fail.** 38% against 62% |
| Order swap (at least 7 of 8 pairs) | **Fail.** 5 of 8 | Pass. 7 of 8 |
| Filler rule | Pass. 3,181 copied, all traced | Pass. 3,382 copied, all traced |
| Reworded input (recorded, no mark) | "pursued" 0%, "ran after" 0%, "chased" 63% | 0%, 0%, 50% |
| Route edit | Pass. 48 of 48 as predicted | Pass. 48 of 48 as predicted |
| Map swap | Pass. Who chased 54% against 25%, two facts 79% against 42% | Pass, narrowly on who chased: 13% against 8%. Two facts 75% against 33% |

**Why the baseline fails.** With routes picked by hand, Qwen3 0.6B gets 20 of the 24 kept-aside puzzles (83%), against 14 (58%) alone. So the model can follow good routes and the map is not finding them. The routes were picked after seeing the practised puzzles, not the kept-aside ones.

**Swapping the model on one map**, Qwen3 0.6B filling the blanks, 48 practised puzzles, no further learning:

| Map | Map 1 | Map 2 |
| --- | --- | --- |
| Fresh | 50% | 60% |
| Raised with Llama 3.2 1B | 60% | 60% |
| Raised with Qwen3 0.6B | 65% | 69% |

The other direction was not run.

**Trials of two changes, not in the page.** Qwen3 0.6B, kept-aside puzzles right (the model alone gets 58%):

| Rule | Map 1, passes 5 / 6 / 9 | Map 2, passes 5 / 6 / 9 | Average |
| --- | --- | --- | --- |
| As built | 33 / 33 / 42% | 25 / 33 / 38% | 34% |
| Names from the story ignored when learning from a question | 58 / 46 / 67% | 54 / 58 / 58% | 57% |
| No count of repeat mistakes | 54 / 42 / 33% | not run | 43% |

Practised puzzles at pass 9: as built 75% and 75%, names ignored 67% and 75%. Map 1 ran on to pass 12: kept-aside 42% as built, 54% with names ignored, 46% with no count.

**The page itself.** Checked in desktop Chromium with a stand-in for the model: stepping, long runs, saving, loading, swapping, stopping and resuming tests, 360 pixel width. With the real Qwen3 0.6B it loaded, then stopped before finishing its first step after 24 minutes; that machine has no graphics chip and ran short of memory. Not yet run on a laptop.

## Version 2, trying small models on the cloud machine (25 December 2026)

Run on the processor with compressed copies of each model, not in a browser. 32 steps: 24 from chase stories, 8 from two-fact stories. "dog" counts the same as "the dog". Every step in every row kept to the blanks, because the rule forces it.

| Model | No example shown | Finished examples shown first |
| --- | --- | --- |
| Llama 3.2 1B | 10 of 32 | 30 of 32 |
| Qwen3 0.6B | 12 of 32 | 28 of 32 |
| Qwen3.5 2B | not measured | 32 of 32 |

The examples use the same kinds of sentences as the puzzles but different stories. The wording was adjusted once after seeing the misses, so expect lower scores on new kinds of puzzles. Reworded questions have not been tried.

**On a laptop, second check page.** Chrome 158 on Linux, built-in graphics, Llama 3.2 1B (16-bit). Kept to the blanks 10 of 10. Right words 9 of 10. A step usually took 2.0 seconds, slowest 3.1. Load 22.6 s, first step 9.6 s. The one miss: "So the answer is the ball" where the kitchen was right.

**Same page and laptop, Qwen3 0.6B (16-bit).** Kept to the blanks 10 of 10. Right words 9 of 10. A step usually took 1.9 seconds, slowest 2.9. Load 10.7 s, first step 8.9 s. The one miss: "The event is: the guard did chased".

**Same page and laptop, Qwen3.5 2B (16-bit).** Kept to the blanks 10 of 10. Right words 10 of 10. A step usually took 4.7 seconds, slowest 9.4. Load 34.4 s, first step 13.3 s.

Kiva's first run of the check page stopped with "Failed to fetch". The second page (thought-map-v2-check-2.html) names the address that failed.

## Version 1.3, 25 December 2026

Run by Claude outside the page, using the page's own test code. A run in desktop Chromium also passed all ten.

The "Two questions" test changed in this version. Its comparison now ignores the count of mistakes as well as the question words, because the count also depends on the question. With only the words ignored, the comparison scored 99% and the test failed.

| Result | Test | Detail |
| --- | --- | --- |
| Pass | Learning | Right answers went from 57% to 99%. 20 of 20 maps ended better than they began. Pass 1 57%. Pass 2 86%. Pass 3 98%. Pass 4 99%. Pass 5 99%. |
| Pass | Two questions | Seeing the question, the map gets 100% right. Without it, it is guessing. Who ran away 100%. Who chased 100%. Question ignored 47%. |
| Pass | Long run | Maps ending below half: 0 of 12 now, 6 of 12 the old way. Now 100%. As in 1.1 46%. |
| Pass | Repeat mistakes | Repeated mistakes per map: 1.1 on average, against 55.6 without the count, over 840 puzzles. |
| Pass | Change of rules | It lets go of an old habit once the habit stops working. Before 100%. Just after 78%. Tenth pass 100%. |
| Pass | Order swap | 7 of 7 pairs swapped both. |
| Pass | Route edit | Predicted: 14 puzzles turn to a named other step where the link was. The other 42 do not change by a word. Happened: 56 of 56 as predicted. Right answers went from 100% to 75%. |
| Pass | Map swap | On “Who ran away”: its own map 100%, the other 44%. On “Two facts”: its own map 100%, the other 18%. Averages over 10 pairs. |
| Pass | Noise | The rule in use learned at least as well as the other two. Quiet once trusted 99%. Same everywhere 95%. None 99%. First rule 52%. |
| Pass | Traceability | 280 threads. 1,845 copied fillers, all traced. 258 open fillers, marked as supplied. |

**Extra checks outside the page:**

- Unseen stories: maps raised on three quarters of the stories got 100% of the rest right at first sight.
- Reworded questions: "Who fled?" 44% right and "Who was the pursuer?" 74%, at first sight.

## Version 1.2, 25 December 2026

Run by Claude outside the page, using the page's own test code. A run in desktop Chromium also passed all eight.

| Result | Test | Detail |
| --- | --- | --- |
| Pass | Learning | Right answers went from 51% to 84%. 20 of 20 maps ended better than they began. Pass 1 51%. Pass 2 67%. Pass 3 73%. Pass 4 78%. Pass 5 84%. |
| Pass | Two questions | With the question words, the map gets 96% right. Without them it is guessing. Who ran away 96%. Who chased 97%. Words ignored 47%. |
| Pass | Long run | Maps ending below half: 0 of 12 with the record, 6 of 12 without it. Record used 82%. Record ignored 46%. |
| Pass | Order swap | 7 of 7 pairs swapped both. |
| Pass | Route edit | Predicted: 17 puzzles turn to a named other step where the link was. The other 39 do not change by a word. Happened: 56 of 56 as predicted. Right answers went from 96% to 73%. |
| Pass | Map swap | On “Who ran away”: its own map 100%, the other 44%. On “Two facts”: its own map 100%, the other 11%. Averages over 10 pairs. |
| Pass | Noise | The rule in use learned at least as well as the other two. Quiet once trusted 82%. Same everywhere 71%. None 80%. First rule 45%. |
| Pass | Traceability | 280 threads. 1,733 copied fillers, all traced. 204 open fillers, marked as supplied. |

**A laptop:** Chrome 158 on Linux. All eight tests pass, and every number matches the table above.

**A long run:** map 2, 28,578 puzzles, 510 full runs on the graph. Saved as `maps/v1.2-map-2-after-28578.json`.

| Runs | All puzzles | Who ran away | Who did the chasing | Two facts | Late clue |
| --- | --- | --- | --- | --- | --- |
| 1 to 43 | 77% | 27% | 98% | 99% | 84% |
| 44 to 86 | 90% | 71% | 98% | 100% | 93% |
| 87 to 129 | 97% | 90% | 100% | 100% | 96% |
| 130 to 172 | 98% | 92% | 100% | 100% | 98% |
| 173 to 215 | 98% | 94% | 100% | 100% | 100% |
| 216 to 258 | 98% | 92% | 100% | 100% | 99% |
| 259 to 301 | 98% | 93% | 100% | 100% | 100% |
| 302 to 344 | 97% | 90% | 100% | 100% | 99% |
| 345 to 387 | 98% | 92% | 100% | 100% | 100% |
| 388 to 430 | 98% | 91% | 100% | 100% | 99% |
| 431 to 473 | 98% | 92% | 100% | 100% | 100% |
| 474 to 510 | 97% | 90% | 100% | 100% | 100% |

## Version 1.1, 25 December 2026

Run by Claude.

| Result | Test | Detail |
| --- | --- | --- |
| Pass | Learning | Right answers went from 49% to 78%. 20 of 20 maps ended better than they began. Pass 1 49%. Pass 2 67%. Pass 3 74%. Pass 4 77%. Pass 5 78%. |
| Pass | Two questions | With the question words, the map gets 89% right. Without them it is guessing. Who ran away 84%. Who chased 94%. Words ignored 47%. |
| Pass | Order swap | 7 of 7 pairs swapped both. |
| Pass | Route edit | Predicted: 18 puzzles turn to a named other step where the link was. The other 38 do not change by a word. Happened: 56 of 56 as predicted. Right answers went from 93% to 75%. |
| Pass | Map swap | On “Who ran away”: its own map 100%, the other 41%. On “Two facts”: its own map 100%, the other 19%. Averages over 10 pairs. |
| Pass | Noise | The rule in use learned at least as well as the other two. Quiet once trusted 79%. Same everywhere 75%. None 76%. First rule 44%. |
| Pass | Traceability | 280 threads. 1,782 copied fillers, all traced. 193 open fillers, marked as supplied. |

**A long run:** map 1, 346 runs, 19,376 puzzles. Saved as `maps/v1.1-map-1-after-19376.json`. Replaying it gives these scores on "Who ran away":

| Runs | Right |
| --- | --- |
| 1 to 50 | 82% |
| 51 to 100 | 71% |
| 101 to 150 | 74% |
| 151 to 200 | 58% |
| 201 to 250 | 53% |
| 251 to 300 | 71% |
| 301 to 346 | 39% |

The step "The chased one runs" had won 90% of its 3,416 uses after "Name the event", but its strength was only 0.24. "The chaser catches" had won 80% and had a strength of 0.79. The map kept the record and did not use it. Version 1.2 does.

## Version 1, 25 December 2026

Run by Claude. The noise test failed under the brief's first noise rule (54% against 83%) and passed after Kiva chose the current rule.

| Result | Test | Detail |
| --- | --- | --- |
| Pass | Learning | Right answers went from 57% to 83%. 20 of 20 maps ended better than they began. Pass 1 57%. Pass 2 75%. Pass 3 78%. Pass 4 82%. Pass 5 83%. |
| Pass | Order swap | 7 of 7 pairs swapped both. |
| Pass | Route edit | Predicted: 19 puzzles turn to a named other step where the link was. The other 23 do not change by a word. Happened: 42 of 42 as predicted. Right answers went from 83% to 81%. |
| Pass | Map swap | On “Who did what”: its own map 100%, the other 35%. On “Two facts”: its own map 100%, the other 20%. Averages over 10 pairs. |
| Pass | Noise | The rule in use learned at least as well as the other two. Quiet once trusted 83%. Same everywhere 83%. None 66%. First rule 54%. |
| Pass | Traceability | 210 threads. 1,359 copied fillers, all traced. 190 open fillers, marked as supplied. |
