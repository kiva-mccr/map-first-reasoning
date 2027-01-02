/* ---------- several readings at once ----------
   Does the work it is given in that order, at most so many at a time. Once one fails, those that still wait fail with it. */
function newLanes(most) {
  let free = most;
  let broke = null;
  const waiting = [];
  return async work => {
    if (free) free--;
    else await new Promise(go => waiting.push(go));
    try {
      if (broke) throw broke.why;
      return await work();
    } catch (why) {
      broke ??= { why };
      throw why;
    } finally {
      const next = waiting.shift();
      if (next) next();
      else free++;
    }
  };
}
/* Gives story number i as facts, when asked for one after the other, and already starts on the next few. story(i) gives
   nothing when there are no more. */
function readAhead(most, story, read) {
  const going = new Map();
  return i => {
    for (let k = i; k < i + most; k++) {
      if (going.has(k)) continue;
      const p = story(k);
      if (!p) break;
      const facts = read(p);
      facts.catch(() => {}); // whoever waits for this story hears of it
      going.set(k, facts);
    }
    const facts = going.get(i);
    going.delete(i);
    return facts;
  };
}
