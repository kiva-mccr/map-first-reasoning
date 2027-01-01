/* The checker: a small model that says whether one sentence follows from another.
   deberta-v3-xsmall-zeroshot-v1.1-all-33 by Moritz Laurer, MIT License, run by Transformers.js, Apache License 2.0. The
   browser downloads both the model (87 MB) and its runtime once and keeps them. */
import { AutoModelForSequenceClassification, AutoTokenizer, env } from '@huggingface/transformers';
const NAME = 'MoritzLaurer/deberta-v3-xsmall-zeroshot-v1.1-all-33';
env.allowLocalModels = false;
/* The checker lies in the folder with the LLMs, if there is one. */
if (window.llmFolder?.caches) {
  env.useCustomCache = true;
  env.customCache = await window.llmFolder.caches.open(env.cacheKey);
}
/* Gives judge(line, options): how sure it is that the line and each option say the same. The weaker of the two
   directions counts. */
export async function makeChecker(note = () => {}) {
  const model = await AutoModelForSequenceClassification.from_pretrained(NAME, {
    dtype: 'q8',
    device: 'wasm',
    progress_callback: p => {
      if (p.status === 'progress' && /onnx$/.test(p.file)) note(p.progress / 100);
    }
  });
  const read = await AutoTokenizer.from_pretrained(NAME);
  const yes = Number(Object.entries(model.config.id2label).find(([, l]) => l === 'entailment')[0]);
  const follows = async (from, to) => {
    const {
      logits: {
        data,
        dims: [, wide]
      }
    } = await model(read(from, { text_pair: to, padding: true, truncation: true }));
    return from.map((_, i) => {
      const l = [...data.slice(i * wide, (i + 1) * wide)];
      return 1 / l.reduce((sum, x) => sum + Math.exp(x - l[yes]), 0);
    });
  };
  return async (line, options) => {
    const sure = [];
    for (let i = 0; i < options.length; i += 8) {
      const some = options.slice(i, i + 8);
      const same = some.map(() => line);
      const there = await follows(same, some);
      const back = await follows(some, same);
      there.forEach((x, k) => sure.push(Math.min(x, back[k])));
    }
    return sure;
  };
}
