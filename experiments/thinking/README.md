# Can a map think with facts an LLM read?

Asked for by Kiva on 31 December 2026, after `../reading/` showed that an LLM can turn stories into facts. The LLM reads, a map does the thinking, and the same LLM alone is the one to beat.

## How it works

1. **The LLM reads.** Qwen3 4B gets three sentences at a time and writes facts such as “Meera's husband is Tomas; Tomas's wife is Meera”. It says each fact both ways round. It doesn't see the question.
2. **The map practises** on solved questions of two and three steps. Every pair of facts that joins the two people asked about teaches a step, such as *when [A] is the sister of [B] and [B] is the mother of [C], then [A] is the aunt of [C]*. It also hides facts and works them out from the rest.
3. **The map thinks.** From all steps that are possible now it takes the one it is surest of, writes the new fact down, and looks again, until the question is answered. A fact that the others speak against is doubted.

A second trial gives the LLM less to do and the map more: `SHORT.md`. A third makes the LLM misread less, mostly by reading suspicious sentences again: `BETTER.md`, 62 against 51% right.

Nothing in `map.mjs` knows what a mother is or which way left is. It starts with no steps.

| File | What |
| --- | --- |
| `map.mjs` | practising, thinking, the thread of an answer; switches in `HOW` |
| `dream.mjs` | practice the map makes up by joining two stories, off to start |
| `ask.mjs` | what the LLM is asked, as a reader and alone |
| `kin.mjs`, `space.mjs` | the two sets of puzzles, and which questions are left out |
| `read.mjs`, `alone.mjs`, `as-facts.mjs` | the LLM reads; the LLM answers alone; the LLM answers from the map's facts |
| `rank.mjs`, `score.mjs`, `check-facts.mjs` | the comparison, one map with its threads, how good the facts are |
| `page/` | the comparison for four LLMs in one HTML file. `card.mjs` notices when the graphics card is reset; the page then loads itself again and goes on. `live.mjs` shows a map that practises and thinks while the LLM reads, only for watching. Next to a thought stands how often answers that sure were right on questions the map had not practised on (`how-sure.mjs`), not the map's own sureness, which drops with every step. `folder.mjs` keeps the LLMs as plain files in a folder the user picks, laid out as on Hugging Face, and works for any page: hand it to esbuild with `inject` |

## The puzzles

- **Families:** CLUTRR (Sinha and others, 2019, CC BY-NC 4.0). Stories put together from sentences that people wrote, with questions that take 2 to 10 steps. Practice comes from the training part of `gen_train23_test2to10`, tuning from its test part. The last test uses the test part of `gen_train234_test2to10`, which shares no story with either.
- **Places:** StepGame (Shi, Zhang and Lipani, 2022, MIT). Where things stand to each other, in many wordings, 1 to 10 steps.
- **Left out:** some CLUTRR sentences say the opposite of the fact they stand for. “X took his son Y out for pizza” is marked as Y being X's father. Questions with such a sentence have a wrong right answer, for the map and the LLM alike: 220 of the 1,146 tuning questions and 225 of the 1,048 kept for the last test. `kin.mjs` finds them by comparing sentences with the set's own facts, without looking at any answer given.

## Rules for the last test, written down before it

Tuned so far: 72 questions of the tuning part. There the maps got 54% right on 4 to 10 steps and the LLM alone 29 to 36%.

- **Questions:** families, 20 for each number of steps from 2 to 10, picked by seed 11 from the 823 fair ones kept for the last test. Nothing of these was run before.
- **Practice:** 500 solved questions of 2 and 3 steps, read by the same LLM. Eight maps, each practises on 400 of them, drawn by luck. No dreaming.
- **The LLM alone:** the same Qwen3 4B, told which words may be the answer and which way round the question is meant. Three ways: the word only with 16 of the practice questions shown, step by step with those 16, and step by step with none. A fourth way, first listing who is whose, did worst in tuning (25%) and is left out.
- **Also run:** the LLM answering step by step from the same facts the map gets, with 16 examples in facts. That says whether the map or the facts make the difference. And its long thinking mode on 27 of the questions, three of each length, because it takes minutes a question here.
- **What decides:** questions of 4 to 10 steps, which neither side practised. The map wins if its lead over the best of the LLM's three ways is above zero in 95% of draws of the questions. If it doesn't, the claim that it reasons better is dropped.
- **Not the same practice:** the LLM can be shown 16 solved questions, not 500. The map gets all 400 because learning from many is what it is for. So a win says “LLM plus trained map beats LLM”, not “beats a trained LLM”.
- **Places** are a second check with the same map code, reported by itself.

## Result of the last test, 31 December 2026

The map wins by the rule above. Right answers on 180 questions that nobody had looked at:

| | 2 and 3 steps | 4 to 10 steps, never practised | The map's lead there |
| --- | --- | --- | --- |
| **Map, with facts Qwen3 4B wrote** (8 maps) | 46% | **49%** (45 to 53) | |
| Qwen3 4B alone, the word only, 16 examples | 13% | 37% | 12 points (3 to 21) |
| Qwen3 4B alone, step by step, 16 examples | 25% | 30% | 20 points (10 to 29) |
| Qwen3 4B alone, step by step | 35% | 29% | 20 points (10 to 30) |

- The lead is smaller than in tuning (54 against 36%), as it should be on questions nothing was tuned on. The lower end of the range is near zero, so the size of the lead is uncertain.
- The map does not fall off with length: 47% at 10 steps, 58% at 4.
- **The thinking makes the difference, not only the facts.** Given the same facts as the map and 16 examples in facts, the LLM gets 36% step by step, 13 points behind (3 to 22).
- **The LLM's long thinking is about level with the map.** On 27 of the questions it gets 52% on 4 to 10 steps (21 questions) and the map 56%, a lead of 4 points that could be anything from -16 to 24. On 2 and 3 steps it is well ahead, 83 against 46% (6 questions). It writes about 1,600 tokens a question, the reading for the map about 100. Nine of the 27 were cut off at 3,000 tokens, so with more room it may do better.
- So the claim that holds is narrow: with a small LLM and little writing, the map gets more right than the LLM alone. Whether it reasons better than long thinking is open. Other LLMs, and stories that are not about families, have not been tried.

## Does the map know when it is right?

Hardly, on long questions. With 250 practice questions read by Qwen3 4B, answers on other short questions were right 63% of the time in the least sure group and 74% in the surest. On 4 to 10 steps the groups differ by less than luck explains. The sureness is good for choosing the next thought, not for telling whether the answer is right. What does show progress is how often it is right on practice questions it had not learned from: 28% after 25, 50% after 100, 70% after 250.

## First run of the page on a home computer, 1 January 2027

Qwen3 4B and the page's own 90 questions, 70 of them of 4 to 10 steps. The map got 35% there and the LLM alone 40% at best (step by step, no examples), a lead of -5 points (-19 to 8). So the lab's win did not repeat. Why:

- **Half the practice.** The page gave each map 200 stories, the lab 400, which was a mistake in the page. On the lab's own questions 200 stories give 39% and 400 give 49%. On the page's questions, with that computer's reading of them, 200 give 38% and 400 give 50% (practice stories as read in the lab).
- **Somewhat worse reading.** The browser's build of Qwen3 finds 89% of the true facts in the practice stories, the lab's build 92%. On the same questions and with 200 stories each, that is 35 against 40%.
- **Not the questions.** With 400 stories the map does as well on these as on the lab's.

Even with 400 stories the lead on these 70 questions would be 10 points, and luck could make it anything from -5 to 24. So the claim stands on the lab's run only until the next one is in.

### Rules for the next run, written down before it

- The page now has 500 practice stories, of which each map gets 400, and 84 new questions of 4 to 10 steps that nobody has looked at. Replies from the first run are kept.
- The new questions decide, for each LLM by itself. The map wins if its lead over the best of the LLM's three ways is above zero in 95% of draws. If it is below zero in 95%, the LLM wins. Anything else is undecided, and is reported as that.
- Long thinking on 27 questions is reported by itself and decides nothing.

## The next run on the same computer, 1 January 2027

By the rule above it is **undecided for all three LLMs that finished**. Share of the 84 new questions answered right, each map with 400 practice stories:

| LLM | map | LLM alone, best short way | lead (95% of draws) |
|---|---|---|---|
| Qwen3 4B | 47% | 37% | 10 (-4 to 24) |
| Qwen3.5 4B | 36% | 40% | -4 (-17 to 8) |
| Nemotron 3 Nano 4B | 29% | 30% | -1 (-13 to 12) |

**What may be claimed.** Not that the map reasons better than an LLM. With Qwen3 4B, and against its short answers only, the map did better in the lab and led by about as much here. Both sets of unseen questions together, 224: 48 against 36%, a lead of 12 (5 to 20). Putting them together was decided after seeing both, so it supports the lab's result but is no new test. With the other two LLMs there is no sign of a lead.

**Long thinking**, on 21 questions of 4 to 10 steps:

- Qwen3: 62% by thinking, 41% by the map, lead of the map -21 (-51 to 10). With the lab's 21 questions: 57 against 49%, undecided (-27 to 10). It takes about 100 seconds a question on that computer.
- Qwen3.5: 33 against 49%, but 22 of its 27 answers in all were cut off at the limit of 3,000 tokens, so this says little.

**How well each LLM reads decides how well its map does.** To see this, one map learned from 3,000 stories with their true facts and then answered all 154 long questions from what each LLM had read:

| LLM that read | true facts found in practice stories | long questions right, by the map that learned from true facts | by the LLM's own maps |
|---|---|---|---|
| Qwen3 | 89% | 55% | 46% |
| Qwen3.5 | 90% | 44% | 39% |
| Nemotron | 83% | 34% | 31% |

Swapping the practice stories between the LLMs changes a map's score by 1 to 4 points, swapping who read the question by 7 to 17. So Qwen3.5 reads the short practice stories as well as Qwen3, but the long ones less usefully. The long stories come without their true facts, so those could not be counted directly.

**Gemma 4 E4B never started, and Nemotron's long thinking did not either.** Both gave "Could not find an implementation for GatherBlockQuantized". The downloaded builds are not broken. The page puts Gemma's word table in normal memory to spare the graphics card, and the browser runtime can read a table packed that way only on the card. Transformers.js 4.3.2 then repeats the first failure for every LLM opened later on the same page, which stopped Nemotron. Both were reproduced with small stand-ins: the table alone opens on the card and fails on the processor, and a model that opened before fails after it. Not fixed in the page: Gemma would need its table on the card as well, which is unlikely to fit in 6 GB, and long thinking decides nothing.
