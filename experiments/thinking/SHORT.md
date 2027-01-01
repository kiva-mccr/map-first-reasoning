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
