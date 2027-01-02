/* ---------- an LLM in a program outside the browser ----------
   That program is llama.cpp's server, started by a start file (program/). It is asked over an address only this computer
   can reach. What comes back looks like an LLM the page loaded itself, so asModel can use either. Relay and the queue
   use it. */
const OUTSIDE = 'http://127.0.0.1:8490';
/* Each start file runs one LLM. */
const STARTS = { 'Qwen3-4B': 'start-llm.bat', 'Qwen3-1.7B': 'start-llm-queue.bat' };
async function outsideLLM(id, at = OUTSIDE) {
  const look = path =>
    fetch(at + path, { signal: AbortSignal.timeout(5000) }).catch(() => {
      throw new Error('The LLM outside Chrome does not answer');
    });
  if ((await look('/health')).status === 503) throw new Error('The LLM outside Chrome is still getting ready');
  const has = (await (await look('/v1/models')).json().catch(() => null))?.data?.[0]?.id;
  if (has !== id) throw new Error(`The program outside Chrome holds another LLM${has ? `, ${has}` : ''}`);
  const create = async q => {
    const gone = () => {
      throw new Error('the program outside Chrome no longer answers');
    };
    const reply = await fetch(`${at}/v1/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        messages: q.messages,
        temperature: q.temperature,
        max_tokens: q.max_tokens,
        stream: true,
        ...(q.response_format && { grammar: q.response_format.grammar }),
        chat_template_kwargs: { enable_thinking: q.extra_body?.enable_thinking !== false }
      })
    }).catch(gone);
    if (!reply.ok) throw new Error(`the program outside Chrome answered with error ${reply.status}`);
    const parts = readReply(reply.body.pipeThrough(new TextDecoderStream()).getReader(), gone);
    if (q.stream) return parts;
    let content = '';
    for await (const part of parts) content += part.choices[0]?.delta?.content ?? '';
    return { choices: [{ message: { content } }] };
  };
  return { form: 'outside', atOnce: 4, unload: async () => {}, chat: { completions: { create } } };
}
/* The parts of a reply as they come, one to a line. A reply that breaks off is an error, so that half a reply is never
   taken for a whole one. */
async function* readReply(reader, gone) {
  let rest = '';
  for (;;) {
    const { done, value } = await reader.read().catch(gone);
    if (done) gone();
    const lines = (rest + value).split('\n');
    rest = lines.pop();
    for (const line of lines) {
      if (!line.startsWith('data:')) continue;
      const words = line.slice(5).trim();
      if (words === '[DONE]') return;
      const part = JSON.parse(words);
      if (part.error) throw new Error(part.error.message ?? 'the program outside Chrome reported an error');
      yield part;
    }
  }
}
