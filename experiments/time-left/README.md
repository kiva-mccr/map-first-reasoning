# How far off the queue's time left is

`replay.mjs` replays saved queues (files from "Save everything", not kept in the repository) with the page's own sums in `src/plan.js`. `make-past.mjs` turns such files into the counts in `src/past-requests.json`. Add new files at the end and run it again when there are new setups.

    node experiments/time-left/replay.mjs first.jsonl second.jsonl reset third.jsonl

"Off by" is the typical factor between the time shown and the time really left, over the whole queue: 1 is exact, 2 is half or double. Each queue is judged with only what the queues before it could teach. "Before" is the page as released in 2.16. "Faster" takes the same requests at 3.3 times the speed, which is simulated.

| Queue (Qwen3 1.7B) | Real hours | Before | Now | Faster, before | Faster, now |
| --- | --- | --- | --- | --- | --- |
| 2.9 | 2.3 | 1.50 | 1.47 | 1.24 | 1.51 |
| 2.11 | 0.5 | 1.96 | 1.36 | 4.07 | 1.34 |
| 2.12 | 14.2 | 1.24 | 1.21 | 2.33 | 1.26 |

A fourth queue came from another computer (GTX 1060, Windows), made with the released 2.16 page after the method was fixed, so it is a real test: 45 minutes of work, with only the other three queues and the speed check to go by. Typically off by 1.24, where the old way was off by 1.84. At the start it guessed 53 minutes (the old way 1 h 54 min), and the "likely by" time held 98% of the time. Its last job was guessed at twice its length, because requests in Coach's jobs are shorter. The queue is in the table of past jobs since then.

- Nearly all the time is new requests, at 4 to 5 seconds each on that laptop whatever the setup. Most puzzles ask nothing new.
- The gain is small on the laptop the old numbers came from, and large elsewhere. In 2.9 on a faster computer the old guess happened to be nearer.
- The "likely by" time held 95% of the time in 2.12, 88% in 2.11 and 46% in 2.9, the first time the small start met every puzzle. A kind of setup that was never run can still take twice as long as guessed.
- Tried and no better: a weight for each puzzle, and a curve for how often an answer is already saved.
- The method was chosen on these same three queues.
