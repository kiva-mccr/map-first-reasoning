/* The two pausing habits are offered only where a simple rule on the words of the lines says they are true: nothing in the story is left to use, or a claim still names more than one.
   The rule is the one from the earlier trial of suggested steps, locked there before it was scored. It reads no puzzle table. */
const JUDGED = new Set(['settled', 'choice']), DETOUR = new Set(['goal', 'split', 'need', 'suppose']);
/* What a claim ends on: the last thing it says, without "the". "so the key is in the hall" ends on "hall". */
const conclusion=c=>bare(c.sentence).replace(/^(From .* it follows that |The event is: |Every .*, so |Since [^,]*, |.* because |.*, so (now )?(it is not true that )?)/,'').replace(/ before that$/,'').toLowerCase();
const endOf=s=>s.split(/ (?:is in|is not in|is a|is|has|had|than|to) /).pop().replace(/^(the|a|an) /,'');
function leftByRule(th,c){
  const L=th.lines,used=new Set(),walk=n=>{if(n==null||used.has(n))return;used.add(n);L[n-1].fillers.forEach(f=>walk(f.line))};walk(c.n);
  if(/^That rules out /.test(c.sentence))L.forEach(l=>{if(!l.template&&/ or /.test(l.sentence))used.add(l.n)});     // the list it picked from is spent
  const has=(line,p)=>(' '+bare(line.sentence).toLowerCase().replace(/[^a-z ]/g,' ')+' ').includes(' '+p+' '),say=conclusion(c),end=endOf(say),ends=/ than /.test(say)?[end,say.split(' ')[0]]:[end];
  const given=L.filter(l=>!l.template&&!l.asks),events=L.filter(l=>l.template==='event'),named=new Set(events.flatMap(l=>l.fillers.map(f=>f.line)));
  const news=given.find(l=>l.kind==='question'&&!named.has(l.n));if(news)return news;                       // something that happened has not been looked at
  if(/ (makes|leaves) /.test(c.sentence)){const e=events.find(l=>!used.has(l.n));if(e)return e}               // a sum has not taken in every change
  else if(!/ put down /.test(c.sentence)){const last=Math.max(0,...events.filter(l=>used.has(l.n)).map(l=>l.n)),who=c.fillers.map(f=>lower(f.words)).filter(w=>!/ /.test(w));
    const e=events.find(l=>!used.has(l.n)&&l.n>last&&[...who,end].some(w=>has(l,w)));if(e)return e}              // something happened later to the same one
  const told=[...used].map(n=>wholeLine(L[n-1]));
  return given.find(l=>l.kind==='fact'&&!used.has(l.n)&&!told.includes(wholeLine(l))&&ends.some(p=>has(l,p)))??null;   // a fact goes on from where the claim ends
}
function judge(t, th) {
  const have = l => th.lines.some(x => x.label === l), c = [...th.lines].reverse().find(l => l.template && !JUDGED.has(l.template) && !DETOUR.has(l.template));
  if (!c || c.kind !== 'fact') return null; const label = t.id + ':' + c.n; if (have(label)) return null;
  const claim = MEM.seenLines(th.lines)[c.n - 1].text.replace(/ ,/g, ','), choice = / or /.test(claim); if (t.id === 'choice' ? !choice : choice || leftByRule(th, c)) return null;
  const fillers = [{ blank: 'claim', words: claim, line: c.n }]; return { label, fillers, from: [c.n], reach: c.n, base: t.id, swaps: [], sentence: wording(t, fillers) };
}
