# Can a small LLM turn stories into facts?

Asked for by Kiva on 30 December 2026: before building anything around "the LLM reads, the map thinks", test the reading.

## Rules, written down before any result on the unseen stories

- **Stories.** MCTest (Richardson, Burges and Renshaw, 2013): short stories written by ordinary people, four questions each, four choices, right answers marked. 20 stories of `mc500.dev` were used to choose how to ask. The first 60 of `mc500.test` (240 questions) were kept unseen until the end.
- **Two forms of facts.** Plain: short sentences of the LLM's own. Fixed: `who | word | what | to, from, in, because ...` with 28 set words, which is closer to what a map can use. The fixed form is made from the plain facts, one at a time.
- **Main measure.** Someone answers the questions from the facts alone, without the story. The loss against answering from the story is what reading lost. Two answer: Qwen3 1.7B and Qwen3 4B. The 4B is the fairer judge of the facts, because its own thinking slips less.
- **By hand.** For the test stories 0, 10, 20, 30, 40 and 50, every fact is marked right, wrong or repeated, and every question is marked by whether the facts hold what it needs. The stories were read before any facts were seen.
- **Good enough** means both: the 4B loses no more than 5 points when it answers from the facts, and at least 9 of 10 facts are right.
- LLMs may have met MCTest in training. Guessing with no story shown is measured to see how much that could help.

## Result, 31 December 2026

60 unseen stories, 240 questions, right answers in percent. The range is how far the difference from "the story itself" could go by luck (95%, whole stories drawn again).

| The questions are answered from | by Qwen3 1.7B | by Qwen3 4B | 4B against the story |
| --- | --- | --- | --- |
| nothing, guessing | 35.4 | 40.8 | -52.1 |
| the story itself | 83.3 | 92.9 | |
| plain facts by the 1.7B | 82.5 | 91.3 | -1.7 (-5.0 to 1.7) |
| the same without copied paragraphs | not run | 88.8 | -4.2 (-7.9 to -0.4) |
| plain facts by the 4B | not run | 88.8 | -4.2 (-7.9 to -0.4) |
| 1.7B facts split in parts, own verb | 78.8 | 86.7 | -6.3 (-10.4 to -2.1) |
| 1.7B facts split in parts, set words | 76.3 | 89.2 | -3.8 (-7.5 to 0.0) |
| 4B facts split in parts, own verb | not run | 88.8 | -4.2 (-7.9 to -0.4) |
| 4B facts split in parts, set words | not run | 87.9 | -5.0 (-8.3 to -2.1) |

Marked by hand, six stories:

| Facts | Marked | Right | Questions they hold the answer to |
| --- | --- | --- | --- |
| 1.7B, plain | 153 | 95%, about 1 in 5 a repeat | 23 of 24 |
| 1.7B, parts, own verb | 171 | 80% | 23 of 24 |
| 1.7B, parts, set words | 185 | 74% | not marked |
| 4B, plain | 165 | 99%, no repeats | 23 of 24 |
| 4B, parts, own verb | 193 | 91% | 23 of 24 |
| 4B, parts, set words | 204 | 89% | not marked |

- **Reading works.** Plain facts pass both marks set beforehand, with either LLM. The margin is thin: about 4 points are lost, and luck alone could make that 8.
- **Copied paragraphs flattered the 1.7B.** 25 of its 1,584 "facts" were whole paragraphs. Leaving out everything over 25 words took 2.5 points off. That check was added after the first results were seen.
- **Splitting facts into parts is where the 1.7B breaks.** It adds scraps ("to airplanes"), swaps speakers and bends meanings ("obeys their mother" for children who did not). The 4B passes both marks in its own verbs, narrowly, and just misses with set words ("kicked Jennifer's leg" became "Erin loses leg").
- **A score can hide damage.** The 4B answers well from damaged facts because it guesses what was meant. A map can't, so the share of right facts matters more than the score.
- **Usual slips:** something said becomes something done, "he" and "she" stay unresolved (1.7B), and small things are left out.
- **Verbs are not shared.** In their own verbs, the 4B's 1,682 facts use 637 different verbs, 419 of them once. A map learns from things that come back, so it would need set words or matching by meaning.

## What this does not show

- That a map can think with these facts. No map was run.
- That a map would beat the LLM. On these questions the LLM alone is at 83 and 93%, so little is left to win. On bAbI, which asks to follow people and things step by step, the 1.7B alone had 55% (`../public-puzzles/`).
- One person's marks, an LLM's (Claude), who knew which LLM wrote what. Six stories are few.
- On the tuning stories set words looked clearly worse than own verbs. The unseen stories did not repeat that.
- The 1.7B read four sentences at a time, which did best on the tuning stories. The 4B read whole stories; pieces were not tried with it.

## A mistake on the way

The first rules for the fixed form did not let the LLM stop after the last word of a line, so it had to write on and wrote nonsense. That was the rules' fault, not the LLM's. All results above are from after the fix.

## Running it

Outside the repository: a build of `llama-server` from llama.cpp, the GGUF files (Q4_K_M), and MCTest's `mc500` files. Stories, facts and replies stay out of the repository. `PORT` is the server's, `ANSWERS` a file for replies.

```
node read.mjs <data> mc500.test 60 plain pieces facts.json      # pieces for the 1.7B, whole for the 4B
node read.mjs <data> mc500.test 60 free pieces parts.json       # steps instead of free: set words
node short.mjs facts.json short.json
node answer.mjs <data> mc500.test 60 answers.json nothing story facts.json short.json parts.json
node compare.mjs <data> mc500.test 60 answers.json
```
