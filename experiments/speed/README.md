# How fast is the LLM in the browser, and outside it?

Two tests that ask the same: 24 parts of Relay's own stories, in Relay's words, with the same four examples in front (`parts.mjs`). `node build.mjs <folder>` writes both.

| File | What |
| --- | --- |
| `outside.ps1` | becomes `speed-test.bat`: llama.cpp (release b13876) on Windows, through Vulkan and through CUDA, one request at a time and four at once, and a larger LLM if wanted |
| `chrome.mjs`, `chrome.html` | become `chrome-speed-test.html`: WebLLM in the browser, as the pages use it |

## The same in both

Stories, examples and settings (no luck, at most 400 tokens, no long thinking, prompts read in pieces of 128 tokens). One request first that doesn't count. Then one clock over all 24 parts, from the first request to the last reply, and nothing is shown while the LLM writes. Facts are counted the same way.

- **Seconds a part** is the number to compare. It holds everything a page waits for.
- **Writes, tokens a second** leaves reading out. llama.cpp counts a reply's first token in it and WebLLM doesn't, which makes llama.cpp look about 2% faster than it is.
- Both files say how many tokens were read and written. llama.cpp read 13,808 in all, remembered ones included. In the browser, reading everything again should come to about as many. If not, the two were not asked the same.

## Not the same

- **The LLM's files.** Both are Qwen3 4B squeezed to about 4 bits a number, but in different ways (Q4_K_M against WebLLM's q4f32 or q4f16). So replies can differ, and with them how much is written.
- **Remembering the examples.** llama.cpp always does. In the browser the page has to, so it is tested with and without. Compare with "remembered".
- **Four at once.** WebLLM as we use it answers one request at a time.

A test of 24 parts is good for speed. It is too small to say which one reads better.

## Outside the browser, on a GTX 1060 with 6 GB, 1 January 2027

One run each.

| | Seconds a part | Writes, tokens a second | Facts right |
| --- | --- | --- | --- |
| Qwen3 4B, Vulkan, one at a time | 1.40 | 47.6 | 107 of 140 |
| Qwen3 4B, Vulkan, four at once | 1.13 | 4 x 11.4 | 107 of 140 |
| Qwen3 4B, CUDA, one at a time | 1.20 | 40.3 | 109 of 142 |
| Qwen3 4B, CUDA, four at once | **0.67** | 4 x 19.3 | 105 of 142 |
| Qwen3.6 35B A3B, CUDA, mostly in normal memory | 2.88 | 23.1 | 116 of 134 |

The larger LLM does not just leave facts out. Of the 112 true facts whose two people are both named in the part, it wrote 93 and the 4B 86. It wrote 18 different facts that are not in the story's own list, the 4B 33. Some of those can still be true, since the list only holds the links a story is built from. With 24 parts this is a hint, not a result.

**In the browser:** not run yet on that card. Until then nothing can be said about how much faster the outside is.
