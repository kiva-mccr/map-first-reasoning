# Trial: matching story wording by meaning

Asked for by Kiva on 27 December 2026 ("match by meaning", "yes 100%"). Nothing here is in the page or in `src/`. An unfamiliar story line is put into the closest wording the memory already knows ("Greta grabbed the rope" becomes "Greta picked up the rope"), and then the engine runs unchanged. The names, things and numbers of a line are carried over as they are, all of them, each once, so only the words between them are judged.

`wordings.mjs` holds the new wordings and the look-alikes ("nearly picked up"). It was committed before any method was tried. The bar of each method was set on its "dev" list, and "test" was scored after. The same author wrote both lists.

## Single sentences

`node score.mjs test show`, `node ask.mjs q17.gguf dev`. Test: 75 wordings, three stories each where there were three, and 26 look-alikes.

| Way | Right | Wrong | Left alone | Look-alikes that fooled it | Download |
| --- | --- | --- | --- | --- | --- |
| Synonym dictionary (WordNet) | 7% | 1% | 91% | 0 | |
| Word or sentence vectors | 0% | 0% | 100% | 0 | 8 to 30 MB |
| Checker: does each sentence follow from the other? (deberta-v3-xsmall-zeroshot-v1.1-all-33, MIT) | 72% | 1% | 27% | 5 | 87 MB |
| Other checkers of this kind | 39 to 71% | 0 to 7% | 22 to 61% | 2 to 9 | 82 to 172 MB |
| Asking Qwen3 1.7B once and keeping its choice (dev list, one try per wording) | 27 of 42 | 15 of 42 | 0 | 15 of 16 | |

Vectors put opposites as close as synonyms, so a bar that keeps out the wrong ones keeps out nearly everything. On the test list the checker was fooled by "promised" and "described" (taken for "gave"), "reached for" ("picked up"), "is no older than" and "rarely lies". Its scores shift a little with what else is judged in the same batch, so a borderline line can fall either way.

## Whole puzzles, no language model

`node whole.mjs prepare`, `node whole.mjs 8`. 8 maps, 152 puzzles never practised, every line that has another wording reworded. Of the reworded lines 66% were put right, 2% wrong, 32% left alone.

| Right answers | As written | Reworded | Reworded and matched |
| --- | --- | --- | --- |
| New stories | 85 | 6 | 58 |
| New stories, hormones "new" | 88 | 6 | 58 |
| Mixes | 0 | 0 | 2 |
| Mixes, hormones "new" | 14 | 0 | 7 |

bAbI "where is it" stories, written by others (`node others.mjs`, 12 puzzles, 6 maps): 0 to 68%.

Reworded questions (`node questions.mjs`, 19 forms from the puzzle pack): 14 have the right known question first. The weak ones are "comes last", "lift to see" and "run off".

## Lifeline with the real Qwen3 1.7B

`node lifeline.mjs now|then <seed> <rounds> <threads>`, results in `results/lifeline.jsonl`. 48 new stories, reworded. The map had practised in Solo and knew all practice stories. "Practice" is 54 reworded puzzles a round.

| | Right, without | Right, with | Calls a puzzle, without | Calls a puzzle, with |
| --- | --- | --- | --- | --- |
| Before practice, map 701 | 13% | 50% | 2.2 | 0.7 |
| Before practice, map 702 | 10% | 58% | 2.5 | 1.4 |
| Map 701 after 1 round | 13% | 27% | 3.2 | 2.1 |
| Map 701 after 2 rounds | 13% | 50% | 3.0 | 2.2 |

An earlier run on 24 of these stories (map 700, before practice) gave 17 against 50% right and 2.3 against 0.6 calls. Practising on reworded stories did not help either side, and with matching it raised the calls from 0.7 to 2.2. Why is not known, and it is one map.

A learned pattern can't help with a new wording on its own: the steps are only offered when a line holds a set word ("went", "gave", "put", "found", "lost", "than", "if"; `needsMet` in `src/engine.js`), so after "handed" the step "the receiver has it" never comes up. Putting the line into a known wording gets past that.

## What a look-alike costs

`node fooled.mjs`: 80 stories in practice wording with one look-alike line added that changes nothing. 75% right without the line, 68% with it left alone, 56% with matching on. "Offered", "promised" and "reached for" were taken every time, the other seven never.

## Size and speed

87 MB for the checker and 14 to 28 MB for the runtime (transformers.js, Apache 2.0). In headless Chromium on a busy 4-core processor: 4 seconds to load from this machine, about a quarter of a second for a new line with four choices. A wording needs judging once if the page remembers it. Not tried on a laptop.

## Running it

The models stay out of the repository. `MODELS` (default `/tmp/nli`) is a folder with `@huggingface/transformers`, `wordnet-db` and `node-llama-cpp` installed, the checkers under `models/<name>/`, and `gguf/q17.gguf`.
