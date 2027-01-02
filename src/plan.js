/* ===== Plans for the queue =====
   A plan is plain data, never code: { "plan": "thought-map", "replace": true or false, "jobs": [...] }. A job asks one
   question and runs two or three sides that differ in their switches, on maps with the same numbers, so the sides meet
   the same luck and the same order of puzzles. Every map practises, then takes a test with learning off: the puzzles it
   practised, then new ones. A job of the kind "public" is the public test (public.js) and a "speed" job times the
   computer. Nothing in here touches the page, so test/queue.mjs can check it. */
const MOST = { jobs: 20, sides: 3, maps: 24, passes: 30, hours: 48 };
/* Turns pasted text into jobs, or throws an error that says in plain words what is wrong.
   rules is { models: [ids], sets: [names], menus: { switch: [values] }, tableOnly: [switches], modelOnly: [switches],
   modelSets: [sets that need a model], fill(model, base) -> all switches }. */
function readPlan(text, rules) {
  const from = text.indexOf('{');
  const to = text.lastIndexOf('}');
  const bad = why => {
    throw new Error(`Nothing was added. ${why}`);
  };
  let plan;
  try {
    plan = JSON.parse(text.slice(from, to + 1));
  } catch {
    bad('That is not a whole plan. Copy it again, from the first { to the last }.');
  }
  if (plan?.plan !== 'thought-map' || !Array.isArray(plan.jobs) || !plan.jobs.length)
    bad('That is not a plan for this page.');
  if (plan.jobs.length > MOST.jobs) bad(`A plan can hold ${MOST.jobs} jobs at most.`);
  const jobs = plan.jobs.map((j, i) => {
    const no = why => bad(`Job ${i + 1}: ${why}`);
    const words = (x, what) =>
      typeof x === 'string' && x.trim() && x.length <= 90 ? x.trim() : no(`${what} is missing or too long.`);
    const whole = (x, usual, most, what) =>
      x === undefined
        ? usual
        : Number.isInteger(x) && x >= 1 && x <= most
          ? x
          : no(`${what} must be a whole number from 1 to ${most}.`);
    if (!j || typeof j !== 'object') no('it is empty.');
    const ask = words(j.ask, 'the question');
    const model = j.model ?? 'none';
    const kind = j.kind ?? 'compare';
    if (model !== 'none' && !rules.models.includes(model)) no(`this page has no model called “${model}”.`);
    if (kind === 'speed') return model === 'none' ? no('a speed check needs a model.') : { kind, ask, model };
    if (kind === 'public' && model === 'none') no('the public test needs a model.');
    if (kind !== 'compare' && kind !== 'public') no(`this page cannot do “${kind}”.`);
    const puzzles = j.puzzles ?? (model === 'none' ? 'all' : 'short');
    if (!rules.sets.includes(puzzles)) no(`there is no set of puzzles called “${puzzles}”.`);
    if (model === 'none' && rules.modelSets?.includes(puzzles))
      no(
        `the puzzles “${puzzles}” need a model. Without one the blanks come from a table, so these would test nothing.`
      );
    if (kind === 'compare' && (!Array.isArray(j.sides) || j.sides.length < 2 || j.sides.length > MOST.sides))
      no(`it needs 2 or ${MOST.sides} sides to compare.`);
    if (j.hours !== undefined && !(j.hours > 0 && j.hours <= MOST.hours))
      no(`hours must be between 0 and ${MOST.hours}.`);
    const settings = (set, what) => {
      for (const [k, v] of Object.entries(set ?? {})) {
        if (!Object.hasOwn(rules.menus, k)) no(`${what} uses a switch this page does not have: “${k}”.`);
        if (!rules.menus[k].includes(v)) no(`${what} sets “${k}” to “${v}”, which is not one of its choices.`);
        if (model !== 'none' && rules.tableOnly.includes(k)) no(`“${k}” does nothing with a model.`);
        if (model === 'none' && rules.modelOnly.includes(k)) no(`“${k}” does nothing without a model.`);
      }
      return set ?? {};
    };
    const all = {
      ...(rules.fill(model, j.base ?? 'here') ?? no(`there are no switches saved as “${j.base}”.`)),
      ...settings(j.shared, 'it')
    };
    /* The public test has four sides of its own (public.js), so a plan only sets how the maps think. */
    if (kind === 'public') {
      const how = { ...all, fills: 'stuck', steps: 'all', practice: 'turn', coach: 'off', lessons: 'off' };
      return {
        kind,
        ask,
        model,
        puzzles: 'public',
        each: whole(j.each, rules.publicEach, rules.publicEach, 'each'),
        maps: whole(j.maps, 3, MOST.maps, 'maps'),
        passes: whole(j.passes, 3, MOST.passes, 'passes'),
        hours: j.hours ?? null,
        sides: rules.publicSides.map(s => ({ ...s, settings: how }))
      };
    }
    const sides = j.sides.map((s, k) => ({
      name: words(s?.name, `the name of side ${k + 1}`),
      settings: { ...all, ...settings(s.set, `side ${k + 1}`) }
    }));
    for (const { name, settings: s } of sides)
      if (s.lessons === 'on' && (s.fills !== 'stuck' || s.notes !== 'on' || s.coach === 'off'))
        no(`“${name}” turns on lessons, which need the coach on, notes on, and a model that only helps when stuck.`);
    for (const { name, settings: s } of sides)
      if (
        model !== 'none' &&
        s.fills !== 'stuck' &&
        (s.thinking === 'on' ||
          s.settled === 'on' ||
          s.kin === 'on' ||
          s.idle === 'aside' ||
          s.dream === 'on' ||
          s.whole === 'on' ||
          s.howsure === 'on' ||
          s.useboard === 'on' ||
          s.chains === 'on' ||
          s.rooms === 'on')
      )
        no(
          `“${name}” turns on a switch for the map’s own thinking, which does nothing when the model fills every blank.`
        );
    for (const { name, settings: s } of sides)
      if (s.chains === 'on' && s.useboard !== 'on')
        no(`“${name}” lets the map start another chain of thoughts, which needs the shared board on.`);
    if (
      new Set(sides.map(s => s.name)).size < sides.length ||
      new Set(sides.map(s => JSON.stringify(s.settings))).size < sides.length
    )
      no('two of its sides are the same.');
    return {
      kind,
      ask,
      model,
      puzzles,
      maps: whole(j.maps, 3, MOST.maps, 'maps'),
      passes: whole(j.passes, 3, MOST.passes, 'passes'),
      hours: j.hours ?? null,
      sides
    };
  });
  return { jobs, replace: plan.replace === true };
}

/*{{src/plan/progress.js}}*/
/*{{src/plan/time-left.js}}*/
/*{{src/plan/results.js}}*/
