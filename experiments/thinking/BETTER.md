# Can the LLM misread long stories less?

Kiva asked for a plan on 1 January 2027, after the map turned out to depend on how well the LLM reads, and said go the same day.

## Where the mistakes are

313 questions of 4 to 10 steps that earlier tests used, read by Qwen3 4B in the way of `README.md`:

- **Length is hardly the cause.** About 1 link in 10 is not read right, in stories of 4 and 5 steps (9.6%) as in those of 8 to 10 (11.1%). Long stories have more links. The map gets 67% right when every link was read right, and about 25% when not.
- **With every mistake repaired** the map would get 82% instead of 45 to 49%. Repairing one kind only: facts nobody said 9 to 10 points, missing links 6 to 9, a wrong word 6 to 7, two people swapped 2 to 3.
- **Across sentences it goes wrong most.** Facts that join people from different sentences are 22% of all facts and 44% of the wrong ones.
- **The puzzle set glues sentences together** without a full stop (“his math class Jose is Patricia's grandfather”), and there twice as many links are not read right.

## The fixes (`better.mjs`, `tidy.mjs`), all off to start

| Switch | What | Extra LLM calls |
| --- | --- | --- |
| `tidy` | code puts back missing full stops and mends broken words such as “Mary 'daughter” | 0.1 a story |
| `reread` | sentences that look misread are read again alone: two words that don't go together for the same two people, or someone in no fact. Which words go together is counted over the practice stories, nobody tells it | 1 a story |
| `near` | facts about two people who share no sentence, nor two neighbouring ones with he or she, are dropped | none |
| `who` | the LLM first puts names where a sentence says he or she | see below |

## Tuning, 110 of those used questions

| | Right | Links of the story read right | Facts about a true link that are wrong |
| --- | --- | --- | --- |
| As before | 48% | 90.4% | 9.8% |
| `who` | 46% | 89.8% | 10.2% |
| `near` | 49% | 90.4% | 9.8% |
| `tidy` | 49% | 91.4% | 10.0% |
| `reread` | 53% | 89.9% | 6.2% |
| `reread`, `near` | 55% | 89.9% | 6.2% |
| `tidy`, `reread` | 51% | 91.9% | 6.0% |
| **`tidy`, `reread`, `near`** | **53%** | **91.9%** | **6.0%** |

`who` is left out: it costs half a call a story and gains nothing. The LLM lost facts while putting names in (“Her name is Ethel” became “Ethel's name is Ethel”). `tidy` is kept because more links are read right with it, although the map's score is 2 points higher without it, a difference well within luck.

## Rules for the test, written down before it

- **Questions:** 350 of 4 to 10 steps, 50 of each, from the tuning part of CLUTRR (`unused.mjs`). No LLM has read them here. The map alone was once tried on that part with perfect facts. The stories are new, but about 60% of their sentence wordings also occur in the stories used before.
- **Two ways of reading, same LLM and same maps:** as before, and with `tidy`, `reread` and `near` on. Both are read anew. 8 maps, each practises on 400 of the 500 stories, read as before.
- **Better**, if the lead over the reading as before is above zero in 95% of draws of the questions. Worse, if it is below zero in 95%. Otherwise undecided.
- **Also reported, deciding nothing:** the lead on stories that `tidy` leaves as they are, because the faults it mends are this puzzle set's own; how many links and facts are right; and the calls and time it costs.
