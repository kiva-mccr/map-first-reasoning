// The others that answer the same questions. node others.mjs <folder with what was read> <test names> <out.json>
//   loop    today's Relay: a fixed loop, read as on the page
//   better  the same loop with the better reading: text tidied, suspicious sentences read again by a rule, far facts dropped
import { llm } from '../reading/llm.mjs';
import { known, factsOf, pieces, read } from '../thinking/ask.mjs';
import { near, pairsOf, READ, readBetter } from '../thinking/better.mjs';
import { load, save } from '../thinking/files.mjs';
import { engine } from './engine.mjs';

const [folder, tests, out] = process.argv.slice(2);
const { ask } = llm(+(process.env.SLOTS ?? 4));
const { R } = engine();
const practice = [...load(`${folder}/practice.json`), ...load(`${folder}/two-practice.json`)];
const plainFacts = async p => {
  const parts = await Promise.all(pieces(p.story, 3).map(([now, before]) => ask(read(now, true, before), '', 400)));
  return known(factsOf(parts.join('\n')), p.story);
};
const learn = async factsIn => R.practise(await Promise.all(practice.map(async p => ({ facts: await factsIn(p), ask: p.ask, answer: p.answer }))));
const pairs = pairsOf(practice.map(p => ({ facts: p.read })));
const count = { read: 0, who: 0, reread: 0 };
const better = async p => {
  Object.assign(READ, { tidy: true, reread: true, near: true });
  return readBetter(p.story, ask, pairs, count);
};
/* Both loops practise on the same stories as +Relay. */
const skill = { loop: await learn(async p => p.read), better: await learn(async p => near(p.text, p.read)) };
const done = {};
for (const t of tests.split(',')) {
  const list = load(`${folder}/${t}.json`);
  const facts = { loop: await Promise.all(list.map(plainFacts)) };
  const was = count.reread;
  facts.better = await Promise.all(list.map(better));
  const rereads = (count.reread - was) / list.length;
  done[t] = list.map((p, i) => {
    const says = k => R.think({ steps: skill[k] }, facts[k][i], p.ask).answer;
    const [loop, good] = [says('loop'), says('better')];
    return { id: p.id, hops: p.hops, loop, better: good, loopRight: loop === p.answer, betterRight: good === p.answer };
  });
  const pc = k => ((100 * done[t].filter(x => x[k]).length) / list.length).toFixed(1);
  console.log(`${t}: today's Relay ${pc('loopRight')}, with the better reading ${pc('betterRight')}, rereads ${rereads.toFixed(2)}`);
}
save(out, done);
