/* These raise maps on thousands of puzzles, which only the puzzle table is quick enough for. */
const TABLE_TESTS = [
  {
    id: 'asked',
    name: 'Two questions',
    how: `Tell ${LEARN_MAPS} fresh maps the same chase stories with two questions, “which one ran away” and “which one did the chasing”, for five passes. Then do it again with the question ignored: no question words, and no count of mistakes per question.`,
    mark: 'Pass if seeing the question adds at least 20 points, and each question ends above 75%.',
    async run() {
      const both = [...oldOnly('swap'), ...oldOnly('chaser')];
      const ran = [];
      const chasing = [];
      const deaf = [];
      const last = (s, opts) => {
        const m = newMap(s);
        let r;
        for (let i = 0; i < 5; i++) r = runPass(m, both, opts);
        return r;
      };
      for (let s = 1; s <= LEARN_MAPS; s++) {
        const r = last(s);
        const kind = f => share(r.filter(t => t.puzzle.family === f));
        ran.push(kind('swap'));
        chasing.push(kind('chaser'));
        deaf.push(share(last(s, { useWords: false, useMistakes: false })));
        await pause();
      }
      const a = mean(ran);
      const b = mean(chasing);
      const c = mean(deaf);
      return {
        pass: (a + b) / 2 - c >= 0.2 && Math.min(a, b) > 0.75,
        says: `Seeing the question, the map gets ${pct((a + b) / 2)} right. Without it, it is guessing.`,
        bars: [
          ['Who ran away', a],
          ['Who chased', b],
          ['Question ignored', c]
        ]
      };
    }
  },
  {
    id: 'long',
    name: 'Long run',
    how: `Raise ${LONG_MAPS} maps on the ${OLD.length} easy puzzles for 40 passes, then again as version 1.1 did, without its record or its count of repeat mistakes. Score the last 10 passes on “${FAMILIES.swap}”, the kind that kept slipping.`,
    mark: 'Pass if the average is above 75% and no map ends below half.',
    async run() {
      const end = async (s, opts) => {
        const m = newMap(s);
        const got = [];
        for (let i = 0; i < 40; i++) {
          const r = runPass(m, OLD, opts);
          if (i > 29) got.push(share(r.filter(t => t.puzzle.family === 'swap')));
          await pause();
        }
        return mean(got);
      };
      const kept = [];
      const ignored = [];
      for (let s = 1; s <= LONG_MAPS; s++) {
        kept.push(await end(s));
        ignored.push(await end(s, { useRecord: false, useMistakes: false }));
      }
      const low = a => a.filter(x => x < 0.5).length;
      return {
        pass: mean(kept) > 0.75 && low(kept) === 0,
        says: `Maps ending below half: ${low(kept)} of ${LONG_MAPS} now, ${low(ignored)} of ${LONG_MAPS} the old way.`,
        bars: [
          ['Now', mean(kept)],
          ['As in 1.1', mean(ignored)]
        ]
      };
    }
  },
  {
    id: 'repeat',
    name: 'Repeat mistakes',
    how: `Raise ${REPEAT_MAPS} maps for 15 passes and count every wrong answer reached by a route that had already failed on that same puzzle. Then again without counting mistakes.`,
    mark: 'Pass if repeats fall by at least half.',
    async run() {
      const count = (s, opts) => {
        const m = newMap(s);
        const failed = new Set();
        let n = 0;
        for (let i = 0; i < 15; i++)
          for (const th of runPass(m, OLD, opts))
            if (!isRight(th)) {
              const k = th.puzzle.id + th.hops.map(h => h.link).join();
              if (failed.has(k)) n++;
              failed.add(k);
            }
        return n;
      };
      const now = [];
      const old = [];
      for (let s = 1; s <= REPEAT_MAPS; s++) {
        now.push(count(s));
        old.push(count(s, { useMistakes: false }));
        await pause();
      }
      const a = mean(now);
      const b = mean(old);
      return {
        pass: a <= b / 2,
        says: `Repeated mistakes per map: ${a.toFixed(1)} on average, against ${b.toFixed(1)} without the count, over ${15 * OLD.length} puzzles.`
      };
    }
  },
  {
    id: 'change',
    name: 'Change of rules',
    how: `Raise ${REPEAT_MAPS} maps for 20 passes, then make “which one did the chasing” mean the opposite and go on for 10 more. A map that holds a grudge would not recover.`,
    mark: 'Pass if that question is above 75% again by the tenth pass.',
    async run() {
      const other = p =>
        oldOnly('chaser').find(q => q.story[0][0] !== p.story[0][0] && q.id.slice(0, -1) === p.id.slice(0, -1)).answer;
      const changed = OLD.map(p => (p.family === 'chaser' ? { ...p, answer: other(p) } : p));
      const at = [[], [], []];
      const kind = r => share(r.filter(t => t.puzzle.family === 'chaser'));
      for (let s = 1; s <= REPEAT_MAPS; s++) {
        const m = newMap(s);
        let r;
        for (let i = 0; i < 20; i++) r = runPass(m, OLD);
        at[0].push(kind(r));
        for (let i = 0; i < 10; i++) {
          r = runPass(m, changed);
          if (i === 0) at[1].push(kind(r));
        }
        at[2].push(kind(r));
        await pause();
      }
      const [a, b, c] = at.map(mean);
      return {
        pass: c > 0.75,
        says: 'It lets go of an old habit once the habit stops working.',
        bars: [
          ['Before', a],
          ['Just after', b],
          ['Tenth pass', c]
        ]
      };
    }
  },
  {
    id: 'noise',
    name: 'Noise',
    how: `Raise ${NOISE_MAPS} maps each way: noise that quiets once a step is trusted, the same noise everywhere (${SET.fixedNoise}), and none. The first rule tried is shown for comparison.`,
    mark: 'Pass if the rule in use ends within 2 points of the better of the next two, or above it.',
    async run() {
      const end = { settled: [], fixed: [], none: [], own: [] };
      for (let s = 1; s <= NOISE_MAPS; s++) {
        for (const n in end) {
          const m = newMap(s);
          let last;
          for (let i = 0; i < 5; i++) last = share(runPass(m, OLD, { noise: n }));
          end[n].push(last);
        }
        await pause();
      }
      const t = mean(end.settled);
      const f = mean(end.fixed);
      const z = mean(end.none);
      const pass = t >= Math.max(f, z) - 0.02;
      return {
        pass,
        says: pass
          ? 'The rule in use learned at least as well as the other two.'
          : 'The rule in use learned worse than one of the other two.',
        bars: [
          ['Quiet once trusted', t],
          ['Same everywhere', f],
          ['None', z],
          ['First rule', mean(end.own)]
        ]
      };
    }
  },
  {
    id: 'trace',
    name: 'Traceability',
    how: 'Check every filler in every thread, easy and harder, while a map is raised for five passes.',
    mark: 'Pass if every copied filler is found word for word in an earlier line, and every other filler is marked as supplied.',
    async run() {
      const m = newMap(1);
      let copied = 0;
      let open = 0;
      let bad = 0;
      let threads = 0;
      for (let i = 0; i < 5; i++)
        for (const th of runPass(m, PRACTICE)) {
          threads++;
          for (const l of th.lines)
            for (const f of l.fillers) {
              const type = T[l.template].blanks[f.blank]?.[0];
              if (f.line === null) {
                open++;
                if (type !== 'open') bad++;
              } else {
                copied++;
                const src = th.lines[f.line - 1];
                if (type === 'open' || !src || src.n >= l.n || !lower(src.sentence).includes(lower(f.words))) bad++;
              }
            }
        }
      return {
        pass: bad === 0,
        says: `${threads} threads. ${copied.toLocaleString('en')} copied fillers, all but ${bad} traced. ${open.toLocaleString('en')} open fillers, marked as supplied.`.replace(
          'all but 0 traced',
          'all traced'
        )
      };
    }
  },
  {
    id: 'fair',
    name: 'Fair puzzles',
    how: `Take each of the ${PACK.puzzles.length} harder puzzles 300 times with steps picked at random.`,
    mark: 'Pass if every puzzle can come out right and can come out wrong.',
    async run() {
      let n = 0;
      let luck = 0;
      const stuck = [];
      for (const p of PACK.puzzles) {
        let right = 0;
        const N = 300;
        for (let i = 0; i < N; i++) {
          const th = startThread(p);
          while (!th.done && th.hops.length < SET.maxHops) {
            const open = TO.filter(id => needsMet(T[id], th.lines) && lookUp(T[id], th));
            if (!open.length) break;
            const id = open[Math.floor(chance(77, n, i, th.hops.length) * open.length)];
            const f = lookUp(T[id], th);
            th.lines.push({
              n: th.lines.length + 1,
              label: f.label,
              template: id,
              sentence: f.sentence,
              kind: T[id].makes,
              fillers: f.fillers,
              from: f.from
            });
            th.hops.push(id);
            if (id === 'answer') {
              th.done = true;
              th.answer = f.fillers[0].words;
            }
          }
          if (isRight(th)) right++;
        }
        n++;
        luck += right / N;
        const wayThere = p.route.reduce((th, id) => {
          const f = th && lookUp(T[id], th);
          if (!f) return null;
          th.lines.push({
            n: th.lines.length + 1,
            label: f.label,
            template: id,
            sentence: f.sentence,
            kind: T[id].makes,
            fillers: f.fillers,
            from: f.from
          });
          if (id === 'answer') th.answer = f.fillers[0].words;
          return th;
        }, startThread(p));
        if (!wayThere || !isRight(wayThere) || right === N) stuck.push(p.id);
        if (n % 40 === 0) await pause();
      }
      return {
        pass: !stuck.length,
        says: stuck.length ? 'Not fair: ' + stuck.join(', ') : 'Every puzzle has a right route and a wrong one.',
        bars: [['Right by luck', luck / n]]
      };
    }
  },
  {
    id: 'harder',
    name: 'Harder puzzles',
    how: `Raise ${HARD_MAPS} fresh maps on all ${PRACTICE.length} practice puzzles, 15 passes each, and score the ${HARDER.length} harder ones.`,
    mark: 'Pass if the last pass is above 75%.',
    async run() {
      const got = await raisedOnAll();
      const at = i => mean(got.map(g => g.passes[i]));
      return {
        pass: at(14) > 0.75,
        says: `Right answers on the harder puzzles went from ${pct(at(0))} to ${pct(at(14))}. The easy ones ended at ${pct(mean(got.map(g => g.easy)))}.`,
        bars: [0, 4, 9, 14].map(i => ['Pass ' + (i + 1), at(i)])
      };
    }
  },
  {
    id: 'unseen',
    name: 'Never practised',
    how: 'Give the same maps puzzles that were held back: new stories, questions worded in a new way, and mixes that need two kinds of route joined.',
    mark: 'Pass if each of the three is above 50%.',
    async run() {
      const got = await raisedOnAll();
      const v = ['story', 'wording', 'mix'].map(k => mean(got.map(g => g[k])));
      return {
        pass: Math.min(...v) > 0.5,
        says: 'These puzzles never teach a map anything, so the score is what carries over.',
        bars: [
          ['New stories', v[0]],
          ['New wording', v[1]],
          ['Mixes', v[2]]
        ]
      };
    }
  },
  {
    id: 'repeats',
    name: 'Repeated runs',
    how: `With mistakes added to about 1 step in 10, raise ${HARD_MAPS} maps on the ${OLD.length} easy puzzles for 10 passes, three ways: each step once, twice with a third run on disagreement, and always three times.`,
    mark: 'Pass if the middle way is within 2 points of always three, for fewer runs, and at least 5 points above once.',
    async run() {
      const got = {};
      for (const w of ['once', 'check', 'always']) {
        got[w] = { right: [], runs: [] };
        for (let s = 1; s <= HARD_MAPS; s++) {
          const how = { slips: 'mixed', repeat: w };
          const m = raiseQuick(s, OLD, 10, how);
          const r = probeQuick(m, OLD, how);
          got[w].right.push(share(r));
          got[w].runs.push(mean(r.map(t => t.calls)));
          await pause();
        }
      }
      const v = w => mean(got[w].right);
      const n = w => mean(got[w].runs).toFixed(1);
      return {
        pass: v('check') >= v('always') - 0.02 && +n('check') < +n('always') && v('check') >= v('once') + 0.05,
        says: `Runs per puzzle: ${n('once')} once, ${n('check')} with a third on disagreement, ${n('always')} always three.`,
        bars: [
          ['Once', v('once')],
          ['Third if needed', v('check')],
          ['Always three', v('always')]
        ]
      };
    }
  },
  {
    id: 'back',
    name: 'Going back',
    how: `Give ${HARD_MAPS} maps raised on every practice puzzle the held-back stories, with mistakes added. After a wrong answer, either go back to the shakiest step or start the puzzle again.`,
    mark: 'Pass if going back rescues at least as many as starting again, less 2 points, for fewer runs.',
    async run() {
      const how = { slips: 'mixed', repeat: 'check' };
      const ways = { none: {}, back: { back: true }, retry: { retry: true } };
      const got = { none: [], back: [], retry: [] };
      const runs = { none: [], back: [], retry: [] };
      for (let s = 1; s <= HARD_MAPS; s++) {
        const m = newMap(s);
        for (let i = 0; i < 8; i++) {
          runPass(m, PRACTICE, how);
          await pause();
        }
        for (const w in ways) {
          const r = probeQuick(m, HELD('story'), { ...how, ...ways[w] });
          got[w].push(share(r));
          runs[w].push(mean(r.map(t => t.calls)));
        }
        await pause();
      }
      const v = w => mean(got[w]);
      const n = w => mean(runs[w]);
      return {
        pass: v('back') >= v('retry') - 0.02 && n('back') < n('retry'),
        says: `Runs per puzzle: ${n('back').toFixed(1)} going back, ${n('retry').toFixed(1)} starting again. Both need to be told the answer was wrong.`,
        bars: [
          ['One try', v('none')],
          ['Going back', v('back')],
          ['Starting again', v('retry')]
        ]
      };
    }
  },
  {
    id: 'grown',
    name: 'Growing patterns',
    how: 'Raise 4 maps on every practice puzzle for 15 passes with taught patterns only, and 4 that may join steps that keep winning. No mistakes added.',
    mark: `Pass if the growing maps are no more than 2 points worse, take at least 5% fewer steps, and never hold more than ${SET.room} patterns of their own.`,
    async run() {
      const got = { taught: [[], []], grown: [[], []] };
      let most = 0;
      for (let s = 1; s <= 4; s++)
        for (const w in got) {
          const how = w === 'grown' ? { grow: ['merge', 'fade'] } : {};
          const m = newMap(s);
          for (let i = 0; i < 15; i++) {
            runPass(m, PRACTICE, how);
            most = Math.max(most, m.grown.length - m.resting.length);
            await pause();
          }
          const r = probeQuick(m, PRACTICE, how);
          got[w][0].push(share(r));
          got[w][1].push(mean(r.map(t => t.hops.length)));
        }
      const [a, b] = [got.taught, got.grown].map(g => g.map(mean));
      return {
        pass: b[0] >= a[0] - 0.02 && b[1] <= a[1] * 0.95 && most <= SET.room,
        says: `Steps per puzzle went from ${a[1].toFixed(1)} to ${b[1].toFixed(1)}. The fullest map had ${most} patterns of its own.`,
        bars: [
          ['Taught only', a[0]],
          ['Growing', b[0]]
        ]
      };
    }
  },
  {
    id: 'leftout',
    name: 'Left out for a while',
    how: 'Raise 6 maps on every practice puzzle for 15 passes, then leave four kinds out for 8 passes and ask them again. Once for each way habits can fade, with the luck set above, and once with the fading and luck of 1.6.',
    mark: 'Pass if maps that never fade still get at least 85% right, and at least 20 points more than under the rules of 1.6.',
    async run() {
      const kinds = ['chaser', 'giver', 'cause', 'next'];
      const gone = PRACTICE.filter(p => kinds.includes(p.family));
      const rest = PRACTICE.filter(p => !kinds.includes(p.family));
      const ways = {
        none: { fade: 'none' },
        similar: { fade: 'similar' },
        old: { fade: 'all', luck: 1, runOut: 'none' }
      };
      const got = {};
      const before = {};
      for (const w in ways) {
        got[w] = [];
        before[w] = [];
        for (let s = 1; s <= 6; s++) {
          const m = newMap(s);
          for (let i = 0; i < 15; i++) {
            runPass(m, PRACTICE, ways[w]);
            await pause();
          }
          before[w].push(share(probeQuick(m, gone, ways[w])));
          for (let i = 0; i < 8; i++) {
            runPass(m, rest, ways[w]);
            await pause();
          }
          got[w].push(share(probeQuick(m, gone, ways[w])));
        }
      }
      const v = w => mean(got[w]);
      return {
        pass: v('none') >= 0.85 && v('none') >= v('old') + 0.2,
        says: `Before they were left out: ${pct(mean(before.none))} never fading, ${pct(mean(before.similar))} fading when similar, ${pct(mean(before.old))} as in 1.6.`,
        bars: [
          ['Never', v('none')],
          ['When similar', v('similar')],
          ['As in 1.6', v('old')]
        ]
      };
    }
  },
  {
    id: 'runout',
    name: 'Running out of steps',
    how: 'With mistakes added to about 1 step in 10, raise 4 maps on every practice puzzle for 10 passes. Once where running out of steps blames those steps lightly, and once where it teaches nothing. Count the first tries that ran out in the last 5 passes.',
    mark: 'Pass if light blame at least halves them, and right first tries are no more than 2 points lower.',
    async run() {
      const got = {};
      for (const w of ['light', 'none']) {
        got[w] = [];
        for (let s = 1; s <= 4; s++) {
          const m = newMap(s);
          for (let i = 0; i < 10; i++) {
            const r = runPass(m, PRACTICE, { slips: 'mixed', repeat: 'check', back: true, runOut: w });
            if (i > 4) got[w].push(...r.map(t => t.first ?? t));
            await pause();
          }
        }
      }
      const out = w => got[w].filter(t => t.answer === null).length / got[w].length;
      return {
        pass: out('light') <= out('none') / 2 && share(got.light) >= share(got.none) - 0.02,
        says: `Out of 100 first tries, ${(out('light') * 100).toFixed(1)} ran out with light blame, against ${(out('none') * 100).toFixed(1)} without.`,
        bars: [
          ['Right, light blame', share(got.light)],
          ['Right, no blame', share(got.none)]
        ]
      };
    }
  },
  {
    id: 'hormone',
    name: 'Hormone-style blame',
    how: 'Raise 6 maps on every practice puzzle for 15 passes: with the rule off, lingering for new questions, and lingering for every question. Then ask the held-back puzzles with new wording or mixed kinds, and the practice puzzles again. No mistakes are added.',
    mark: 'Pass if, lingering for new questions, held-back puzzles go up by at least 5 points and practised ones drop by no more than 2.',
    async run() {
      const far = [...HELD('wording'), ...HELD('mix')];
      const got = {};
      const near = {};
      for (const w of ['off', 'new', 'all']) {
        got[w] = [];
        near[w] = [];
        for (let s = 1; s <= 6; s++) {
          const m = newMap(s);
          const how = { back: true, hormone: w };
          for (let i = 0; i < 15; i++) {
            runPass(m, PRACTICE, how);
            await pause();
          }
          got[w].push(share(probeQuick(m, far, how)));
          near[w].push(share(probeQuick(m, PRACTICE, how)));
        }
      }
      const v = w => mean(got[w]);
      const n = w => mean(near[w]);
      return {
        pass: v('new') >= v('off') + 0.05 && n('new') >= n('off') - 0.02,
        says: `Practised puzzles: ${pct(n('off'))} off, ${pct(n('new'))} for new questions, ${pct(n('all'))} for every question. The bars show the held-back ones.`,
        bars: [
          ['Off', v('off')],
          ['For new questions', v('new')],
          ['For every question', v('all')]
        ]
      };
    }
  },
  {
    id: 'feelings',
    name: 'Good and bad feelings',
    how: 'Raise 6 maps on every practice puzzle for 15 passes: with hormones off, and with good and bad feelings. Then ask the held-back puzzles with new wording or mixed kinds, and the practice puzzles again. No mistakes are added.',
    mark: 'Pass if, with feelings, held-back puzzles go up by at least 5 points and practised ones drop by no more than 2.',
    async run() {
      const far = [...HELD('wording'), ...HELD('mix')];
      const got = {};
      const near = {};
      for (const w of ['off', 'apart']) {
        got[w] = [];
        near[w] = [];
        for (let s = 1; s <= 6; s++) {
          const m = newMap(s);
          const how = { back: true, hormone: w };
          for (let i = 0; i < 15; i++) {
            runPass(m, PRACTICE, how);
            await pause();
          }
          got[w].push(share(probeQuick(m, far, how)));
          near[w].push(share(probeQuick(m, PRACTICE, how)));
        }
      }
      const v = w => mean(got[w]);
      const n = w => mean(near[w]);
      return {
        pass: v('apart') >= v('off') + 0.05 && n('apart') >= n('off') - 0.02,
        says: `Practised puzzles: ${pct(n('off'))} off, ${pct(n('apart'))} with feelings. The bars show the held-back ones.`,
        bars: [
          ['Off', v('off')],
          ['Good and bad feelings', v('apart')]
        ]
      };
    }
  }
];
