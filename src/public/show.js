/* ----- the public test's table, in the place of a comparison's numbers and curves ----- */
function drawPublic(job) {
  const rows = publicRows(seenRuns(job), job);
  const share = v => (v === null ? '–' : pct(v));
  const body = $('qpublic').tBodies[0];
  body.textContent = '';
  for (const r of rows) {
    const tr = make('tr');
    const name = make('th', '', r.name);
    name.scope = 'row';
    const many = r.way === 'map' && r.maps ? `${r.maps} ${r.maps === 1 ? 'map' : 'maps'} done` : r.maps ? 'Done' : '';
    const state = [many, !job.over && r.now].filter(Boolean).join(', ') || (job.over ? 'Not run' : 'Waiting');
    name.append(make('small', '', state[0].toUpperCase() + state.slice(1)));
    tr.append(
      name,
      make('td', '', share(r.right)),
      make('td', '', share(r.inStory)),
      make('td', '', r.requests === null ? '–' : r.requests.toFixed(1))
    );
    body.append(tr);
  }
  $('qpublicnote').textContent =
    `${testsIn(job)} public puzzles from bAbI and BIG-Bench Hard. The LLM may have seen them in its training.`;
  $('qnow').textContent = publicVerdict(seenRuns(job), job, job.over);
}
