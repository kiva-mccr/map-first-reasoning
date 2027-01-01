/* Every request starts with the same finished examples for its step. The model reads those once, on their own, and each
   request for that step carries on from a copy of what it had read. The examples and the rest are always read as two
   parts, also the first time: reading in one go rounds a little differently, which can tip a close call to another
   word, and an answer must not depend on what was asked before it. The oldest are let go when they would fill too much
   of the model's memory. With on set to false, everything is let go and each request is read in one go, exactly as the
   library does by itself. */
function keepExamples(pipeline, room = 0.5) {
  const { tvm } = pipeline;
  const kept = new Map();
  const most = pipeline.prefillChunkSize;
  const n = v => tvm.scalar(v, 'int64');
  tvm.beginScope();
  const fork = tvm.detachFromCurrentScope(tvm.getGlobalFunc('vm.builtin.kv_state_fork_sequence'));
  tvm.endScope();
  const each = work => {
    tvm.beginScope();
    pipeline.getActiveKVStates().forEach(work);
    tvm.endScope();
  };
  const drop = id => each(s => pipeline.fKVCacheRemoveSequence(s, n(id)));
  const letGo = key => {
    drop(kept.get(key).id);
    kept.delete(key);
  };
  const read = pipeline.getInputData.bind(pipeline);
  const clear = pipeline.resetKVCache;
  const forget = () => [...kept.keys()].forEach(letGo);
  let next = 1;
  let on = true;
  pipeline.resetKVCache = () => {
    if (!on) {
      clear.call(pipeline);
      return;
    }
    drop(0);
    each(s => pipeline.fKVCacheAddSequence(s, n(0)));
  };
  pipeline.getInputData = async () => {
    if (!on || pipeline.filledKVCacheLength) return read();
    const all = await read();
    const parts = pipeline.conversation.getPromptArray(pipeline.config).slice(0, -2);
    if (!parts.length || all[0].length !== 1 || parts.some(p => typeof p !== 'string')) return all;
    const tokens = all[0][0];
    const key = parts.join('\u0000');
    let was = kept.get(key);
    if (!was) {
      const length = parts.reduce((sum, p) => sum + pipeline.tokenizer.encode(p).length, 0);
      if (length > most) return all;
      let held = length;
      for (const k of kept.values()) held += k.length;
      for (const [old, k] of kept) {
        if (held <= pipeline.contextWindowSize * room) break;
        held -= k.length;
        letGo(old);
      }
      // in pieces, if this model has to read in pieces (models.json)
      for (let at = 0; at < length; at += pipeline.prefillChunkSize) {
        const piece = tokens.slice(at, Math.min(length, at + pipeline.prefillChunkSize));
        await pipeline.embedAndForward([piece], piece.length);
      }
      was = { id: next++, length };
      each(s => fork(s, n(0), n(was.id), n(length)));
    }
    kept.delete(key);
    kept.set(key, was); // newest last
    drop(0);
    each(s => fork(s, n(was.id), n(0), n(was.length)));
    pipeline.filledKVCacheLength = was.length;
    return [[tokens.slice(was.length)], all[1] - was.length, all[2]];
  };
  return {
    forget,
    get on() {
      return on;
    },
    set on(now) {
      if (on && !now) forget();
      on = now;
    }
  };
}
