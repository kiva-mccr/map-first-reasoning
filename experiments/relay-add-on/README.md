# +Relay: does the thought map think better with facts an LLM read?

Asked for by Kiva on 2 January 2027: Relay should be an add-on, like +Coach, that feeds facts into the thought map. Lab only. The page changes only if this passes.

## How it works here (`engine.mjs`)

The LLM reads a story into facts. They go into Lifeline's thread in story order, and Lifeline's own map picks every step, with the same rules for choosing and learning as always. Six steps are added, offered only when a story was read into facts:

| Step | What it does |
| --- | --- |
| Join two facts | writes the next join on the way to an answer. Which two facts make which third is what today's Relay learned from practice |
| Try another way | looks for a way that uses none of the facts used so far |
| Notice a clash | names two facts, or two conclusions, that don't go together |
| Read a sentence again | the LLM reads one sentence by itself, and the facts are replaced by what it says now. Costs one request |
| State the answer | possible once there is a conclusion about the two people |
| Say so when unsure | answers "I'm not sure". In practice it counts as good when the answer the map had was wrong |

When to check is not a rule. The map sees plain signs, such as "two ways lead to different answers" or "the facts go together", and learns from practice what each step is worth under them (the board's way, see `../board/README.md`).

Questions of 2 and 3 steps teach. Longer ones never do.

## Rules for the test, written down before any result on it

- **Same LLM everywhere:** Qwen3 4B (Q4_K_M) on a processor.
- **Questions nobody read here before:** 264 from CLUTRR (4 to 10 steps, `test.json`, all fair ones that were left), and 100 of our own stories in which two separate ways lead to the answer (`two-test.json`, 4 to 6 steps).
- **Who takes part:** *today's Relay* (fixed loop, read as on the page), *today's Relay with the better reading* (fixed loop, fixed rereading, as in `../thinking/BETTER.md`), *+Relay* (8 maps), *Lifeline alone* (reads the plain story, the same LLM fills blanks when stuck, on 70 of the questions because it is slow), *the LLM alone*, step by step.
- **The page may change** if +Relay leads both Lifeline alone and today's Relay, each with a lead above zero in 95% of draws of the questions, on all 364 together.
- **The harder question: is it the map's choosing that helps?** +Relay against today's Relay with the better reading. Both read equally well, so a lead comes from deciding when to check. If +Relay doesn't lead here, the report says that the gain is the reading, not the thinking.
- "I'm not sure" counts as not right. How often it was said, and how often the answer behind it was wrong, is reported beside it.
- **Public puzzles** (bAbI, 115 as in `../public-puzzles/`): Lifeline with the story put by the LLM into wordings the board knows, against Lifeline alone and the LLM alone. Reported, not part of the rule, because nearly half need answers the map can't say.
- Tuning is done on practice stories and on the 350 CLUTRR questions of `BETTER.md`, never on the test.

## Settings, fixed before the test

Tried on 70 of the tuning questions with 4 maps each: how much a check that brought nothing weakens the pull to check again (0, 0.02, 0.05, 0.25), 3 or 8 rounds of practice, with and without curiosity. All gave 63 to 67% right, too close to tell apart, except that with 0 the map rereads 4.6 sentences a story instead of about 0.5. Chosen: 0.05, 3 rounds, no curiosity. Maps practise on 350 stories of 2 and 3 steps (250 from CLUTRR, 100 of ours). The joining is learned from 600.

## Result, 2 January 2027

**Not passed: the page doesn't change.** 364 new family questions, 8 maps, all read by the same LLM on a graphics card.

| | Right | Wrong | No answer | Sentences read again |
| --- | --- | --- | --- | --- |
| LLM alone, step by step, no examples shown | 31% | 69% | | |
| Today's Relay | 48% | 45% | 8% | |
| **+Relay** | **51%** | **36%** | **13%, "I'm not sure"** | **0.6 a story** |
| Today's Relay with the better reading | 55% | 37% | 8% | 1.1 a story |

| +Relay leads by | Right | Wrong answers |
| --- | --- | --- |
| today's Relay | 3 (-1 to 8) | -9 (-14 to -4) |
| today's Relay with the better reading | -4 (-7 to -2) | -1 (-3 to 1) |
| the LLM alone | 20 (14 to 27) | |

- **The lead over today's Relay may be luck**, so the rule isn't met. And with equally good reading the fixed loop gets more right, so the map's choosing did not help here.
- **The map did learn when to check.** Reading a sentence again counted as worth it in 78% of uses when two facts did not go together, and in 38% when they did. Nothing in the code says so.
- **It saves requests.** Afterwards, the same maps without the signs got 53% right with 3.4 rereads a story, and without the small cost for idle checks 54% with 4.6, against 51% with 0.6. These two were not part of the test.
- **It gives fewer wrong answers than today's Relay.** Of its "I'm not sure", nearly nine in ten stood before a wrong answer or none.
- **It did not learn to try another way,** not even on the stories with two ways (it tried in 22% of thoughts there). Only 100 of its 350 practice stories have a second way, and no sign tells it that one may exist.
- **The joining is the other limit.** With perfect facts today's Relay gets 86% on CLUTRR but only 48% on our stories with two ways, which use links such as grandfather and uncle more often. Practising on cleanly read stories only, or on true facts, made no clear difference here (one look, afterwards).
- **Limits:** one LLM, family stories only, one way of writing the signs. The LLM alone saw no solved examples, while the maps practised on 600, so the 20 points are not a fair match between the two.
