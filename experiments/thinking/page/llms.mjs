// The LLMs of the page and the two libraries that run them on the graphics chip.
// WebLLM has ready builds of the two Qwens, also for chips without 16-bit numbers. The other two only exist for Transformers.js.
import { CreateMLCEngine } from '@mlc-ai/web-llm';
import { AutoModelForCausalLM, AutoTokenizer, env, TextStreamer } from '@huggingface/transformers';
import { watched } from './card.mjs';
import { patient } from './folder.mjs';
env.allowLocalModels = false;
env.fetch = patient;

export const LLMS = [
  { id: 'qwen3', name: 'Qwen3 4B', size: 2.3, web: 'Qwen3-4B' },
  { id: 'qwen35', name: 'Qwen3.5 4B', size: 2.4, web: 'Qwen3.5-4B' },
  { id: 'nemotron', name: 'Nemotron 3 Nano 4B', size: 2.6, onnx: 'onnx-community/NVIDIA-Nemotron-3-Nano-4B-BF16-ONNX' },
  { id: 'gemma', name: 'Gemma 4 E4B', size: 5.6, onnx: 'onnx-community/gemma-4-E4B-it-ONNX', split: true },
];
const chip = async () => {
  const a = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' });
  if (!a) throw new Error('This browser offers no graphics chip. Restart Chrome or Edge and try again.');
  return a.features.has('shader-f16');
};

/* ask(messages, most, think, saw) gives the whole reply. While it is written, saw(text so far, tokens so far) is called for every token. */
export async function open(llm, note) {
  const engine = await watched(() => load(llm, note));
  return { ask: (...what) => watched(() => engine.ask(...what)), close: () => engine.close() };
}
/* Long prompts go to the card in pieces of this many tokens. WebLLM takes 1,024 at once, which can keep an older card busy for
   longer than the two seconds Windows allows before it resets it. */
const PIECE = 128;
async function load(llm, note) {
  const small = await chip();
  if (llm.web) {
    const engine = await CreateMLCEngine(`${llm.web}-q4f${small ? 16 : 32}_1-MLC`, { initProgressCallback: p => note(p.progress, p.text) });
    for (const p of engine.loadedModelIdToPipeline?.values() ?? []) if (p.prefillChunkSize > PIECE) p.prefillChunkSize = PIECE;
    return {
      async ask(messages, most, think, saw) {
        await engine.resetChat();
        let text = '', n = 0;
        for await (const part of await engine.chat.completions.create({ messages, temperature: 0, max_tokens: most, stream: true, extra_body: { enable_thinking: think } })) {
          const more = part.choices[0]?.delta?.content;
          if (more) saw((text += more), ++n);
        }
        return think ? text : text.replace(/^\s*<think>\s*<\/think>\s*/, '');
      },
      close: () => engine.unload(),
    };
  }
  const seen = new Map(), progress_callback = p => {
    if (p.status !== 'progress') return;
    seen.set(p.file, [p.loaded, p.total]);
    const all = [...seen.values()];
    note(all.reduce((a, x) => a + x[0], 0) / Math.max(llm.size * 1e9, all.reduce((a, x) => a + x[1], 0)), '');
  };
  const read = await AutoTokenizer.from_pretrained(llm.onnx, { progress_callback });
  // Gemma's word table alone is over 2 GB, so it stays in the computer's own memory.
  const model = await AutoModelForCausalLM.from_pretrained(llm.onnx, { dtype: small ? 'q4f16' : 'q4', device: llm.split ? { embed_tokens: 'wasm', decoder_model_merged: 'webgpu' } : 'webgpu', progress_callback });
  return {
    async ask(messages, most, think, saw) {
      let part = '', n = 0;
      const streamer = new TextStreamer(read, { skip_prompt: true, token_callback_function: () => saw(part, ++n), callback_function: more => (part += more) });
      const input = read.apply_chat_template(messages, { add_generation_prompt: true, return_dict: true, enable_thinking: think });
      const out = await model.generate({ ...input, max_new_tokens: most, do_sample: false, streamer });
      const text = read.batch_decode(out.slice(null, [input.input_ids.dims[1], null]), { skip_special_tokens: !think })[0];
      // Gemma ends its thinking with a mark of its own.
      return text.replace(/<channel\|>/g, '</think>').replace(/<\|im_end\|>|<turn\|>|<end_of_turn>|<eos>|<\/s>/g, '').replace(/^\s*<think>\s*<\/think>\s*/, '').trim();
    },
    close: () => model.dispose(),
  };
}
