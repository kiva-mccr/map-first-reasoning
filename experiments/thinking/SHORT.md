# Can the LLM do less and the map more?

Asked for by Kiva on 1 January 2027: the LLM seemed to do a large part of the thinking. Today it reads three sentences at a time and writes every fact both ways round, which is a small step of thinking, and it adds facts that nobody said. Here it only copies, and the map learns the rest.

## How it works

1. **The LLM copies** (`plain.mjs`, `read-plain.mjs`). It gets one sentence, with the story so far to know who is meant, and writes each fact once, the way the sentence says it: “Priya and her father Rohan”. It is told not to turn facts round and not to work anything out.
2. **“her” and “his” are kept.** They are the only clue to what Priya is to Rohan. Without them even perfect facts that are told once leave the map at about 62% on long questions, with them it gets 85 to 90%.
3. **The map learns what goes together about one person** (`signs.mjs`, switch `signs`): someone called “her” or a wife is an aunt, not an uncle. It counts this over its practice stories. Nobody tells it which words are for women.
4. **The map learns to turn facts round** (switch `turn`): when [B] is the father of [A], then [A] is the son or daughter of [B]. It learns this from the places where its own thoughts show both sides.

Both switches are off to start, and then the map is exactly the one of `README.md`.

## Tuning, 84 questions of 4 to 10 steps

Practice: the same 500 stories as in `README.md`, 400 for each of 8 maps.

| | Right |
| --- | --- |
| Today's way: both ways round, three sentences at a time | 50% |
| Copied once, the map of `README.md` | 33% |
| Copied once, the map learns what goes together | 40% |
| Copied once, the map learns to turn facts | 36% |
| **Copied once, both** | **48%** |

Tried and not kept: writing each fact once but still three sentences at a time (the LLM went on turning facts round and making some up, and found 79% of the links instead of 87%), copying the family word exactly as it stands (“dad”, 83%), doubting facts that don't go with what else a person is called (switch `clash`, 47%), and letting the map think of a fact with its two people swapped (41% and less).

## Rules for the test, written down before it

- **Questions:** 173 of 4 to 10 steps that no test here has used and nobody has looked at (`fresh.mjs`).
- **Setting:** as tuned, `signs` and `turn` on, nothing else changed. 8 maps each way, each practises on 400 of the 500 stories.
- **Does the map do the work the LLM no longer does?** Yes, if with the two switches it gets more right from the copied facts than without them, above zero in 95% of draws of the questions.
- **Is the short way as good as today's?** Only said if the low end of its lead over today's way is above -10 points. If the lead is below zero in 95% of draws, it is worse. Otherwise undecided.
- **Also reported:** how many of the story's links were found right, and how much the LLM wrote and read.

## Result, 1 January 2027

| 173 new questions of 4 to 10 steps | Right | Links of the story found right | Written facts that are right | The LLM wrote |
| --- | --- | --- | --- | --- |
| Today's way | 45% | 90% | 82% | 26,600 tokens |
| Copied once, map without the two switches | 32% | 86% | 88% | 10,700 tokens |
| **Copied once, map that turns facts itself** | **42%** | 86% | 88% | **10,700 tokens** |

- **The map does take over that work.** Learning to turn facts is worth 10 points (6 to 15), so yes by the rule. Either switch alone gives 4 or 5.
- **Whether the short way is as good as today's is undecided.** It is 3 points behind, and luck could make that anything from 11 behind to 5 ahead. The rule asked for no worse than 10 behind, and it just misses that.
- **The LLM writes 60% less.** The time fell by only 27% on a processor (33 to 24 minutes for the 173 stories), because it is asked three times as often and reads the instructions and the story so far each time. Not timed on a graphics card.
- **Less is made up.** Written facts are wrong less often, but a few more links are missed.
- **What holds both ways back is still misreading.** The LLM sometimes swaps the two people (“Helen and her sister Kent” for “Kent invited his sister Helen”). With perfect facts told once, the same map gets 85 to 90% in tuning. Spotting such facts by what doesn't go together did not help in tuning; why is not known.
- **The LLM still does one piece of thinking:** finding out who “he” or “her” is.

To run it: `fresh.mjs`, `read.mjs` and `read-plain.mjs`, then `compare.mjs` with `SET=signs=1,turn=1`. Outside the repository: the CLUTRR files and a `llama-server` with Qwen3 4B (Q4_K_M), as in `README.md`.
