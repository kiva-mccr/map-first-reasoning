import fs from 'fs';import {lm} from './lm.mjs';
const part=+(process.env.PART||0),rules=(process.argv[2]||'as is,full set').split(','),seeds=(process.argv[3]||'1').split(',').map(Number),P=+(process.argv[4]||5);
let src=fs.readFileSync('../v21/engine.js','utf8');const cut=(a,b,n=1)=>{if(src.split(a).length!==n+1)throw new Error('anchor '+a.slice(0,60));src=src.replaceAll(a,()=>b)};
// comfort: remembers what worked on this question, fades slowly, never the names
cut("/ (1 + missed * SET.mistakeWeight), missed,","/ (1 + missed * SET.mistakeWeight) * (R.comfort ? 1 + Math.min(1, comfort(map, mistakeKey(th.puzzle, th.last + '>' + id)) / 3) : 1) / (R.far ? 1 + .1 * felt(map, id) : 1) / (R.patience && id === 'answer' ? 2.2 : 1), missed,");
cut("if (th.skip.has(id) ||","if (th.skip.has(id) || th.tabu?.has(spot(th) + '#' + id) ||");
cut("map.puzzlesSeen, hop, LINK_IDS","map.puzzlesSeen, hop + (th.undo || 0) * 20, LINK_IDS");
cut("function learn(map, th) {",`let R = {};
const spot = th => th.lines.map(l => l.sentence).join('~'), idsOf = th => th.hops.map(h => h.link.split('>')[1]);
const comfort = (map, k) => { const h = (map.h ??= {})[k]; return h ? h[0] * Math.pow(.5, ((map.t || 0) - h[1]) / 3000) : 0; };
const felt = (map, id) => { const h = (map.f ??= {})[id]; return h ? h[0] * Math.pow(.5, ((map.t || 0) - h[1]) / 200) : 0; };
const cKeys = (ask, ids) => { const n = ids.length, last = ids[n - 1] ?? 'start', pair = (ids[n - 2] ?? 'start') + '>' + last; return ['g' + last, 'p' + pair, 'a' + ask + '|' + pair, 'r' + ask + '|' + ids.join('>')]; };
const value = (map, ask, ids) => { let v = .5; for (const k of cKeys(ask, ids)) { const r = (map.c ??= {})[k]; if (r) v = (r[0] + 2 * v) / (r[1] + 2); } return v; };
function blame(map, th) { const n = th.hops.length; if (!R.local) return th.hops.map(h => R.quarter && !h.link.endsWith('>answer') ? .25 : 1);
  const ask = askShape(th.puzzle).join(' '), w = idsOf(th), v = w.map((_, k) => value(map, ask, w.slice(0, k))).concat(0), d = w.map((_, k) => Math.max(0, v[k] - v[k + 1])), m = Math.max(...d); return d.map((x, i) => m ? x / m : +(i === n - 1)); }
function learn(map, th) {`);
cut("const used = new Set(), changes = {};","const used = new Set(), changes = {}, W = right ? null : blame(map, th), pt = {}, tt = {}; th.hops.forEach((h, i) => { const q = right ? 1 : W[i], to = h.link.split('>')[1]; if (right || R.local || rested.has(h.line)) { pt[h.link] = Math.max(pt[h.link] ?? 0, q); tt[to] = Math.max(tt[to] ?? 0, q); } });");
cut("th.hops.forEach(h => { const l = map.links[h.link]; l.uses++; if (right) l.wins++; if (rested.has(h.line)) used.add(h.link); });","th.hops.forEach((h, i) => { const l = map.links[h.link]; l.uses += right ? 1 : W[i]; if (right) l.wins++; if ((R.local && !right) || rested.has(h.line)) used.add(h.link); });");
cut("SET.rate * surprise * (right ? 1 : -1))) : 0;\n    l.strength","SET.rate * surprise * (right ? 1 : -1) * pt[id])) : 0;\n    l.strength");
cut("SET.rate * surprise * (right ? 1 : -1))) : 0;\n    map.words","SET.rate * surprise * (right ? 1 : -1) * tt[key.split('>')[1]])) : 0;\n    map.words");
cut("map.mistakes[key] = (map.mistakes[key] ?? 0) + 1; }","map.mistakes[key] = (map.mistakes[key] ?? 0) + pt[id]; if (R.comfort && right) (map.h ??= {})[key] = [Math.min(12, comfort(map, key) + 1), map.t || 0]; }");
cut("if (rested.has(h.line)) askedWords","if ((R.local && !right) || rested.has(h.line)) askedWords");
cut("r[1]++; if (right) r[0]++; }","r[1] += right ? 1 : tt[key.split('>')[1]]; if (right) r[0]++; }");
cut("map.routes[route] = rate + .3 * ((right ? 1 : 0) - rate);","map.routes[route] = rate + .3 * ((right ? 1 : 0) - rate); { const ask = askShape(th.puzzle).join(' '), w = idsOf(th); for (let k = 0; k <= w.length; k++) for (const key of new Set(cKeys(ask, w.slice(0, k)))) { const c = (map.c ??= {})[key] ??= [0, 0]; c[0] = c[0] * .98 + (right ? 1 : 0); c[1] = c[1] * .98 + 1; } map.f ??= {}; if (R.far && !right) for (const id in pt) if (pt[id] > 0) { const to = id.split('>')[1]; map.f[to] = [Math.min(12, felt(map, to) + pt[id]), map.t || 0]; } map.t = (map.t || 0) + 1; }");
cut("while (!th.done) await hop(map, th, model, how);",`const ask = askShape(p).join(' '), base = th.lines.length; th.steps = 0;
  while (!th.done) { const n = th.hops.length; await hop(map, th, model, how); if (th.hops.length === n) continue; th.steps++;
    if (R.alarm && (th.undo || 0) < 4 && th.hops[n].options.length > 1) { const w = idsOf(th), a = value(map, ask, w.slice(0, -1)), b = value(map, ask, w); if (b < .5 && a - b > .1) {
      th.lines.length = base + n; const id = w[n]; th.hops.length = n; th.last = n ? w[n - 1] : 'start'; th.done = false; th.answer = null; th.skip = new Set(); (th.tabu ??= new Set()).add(spot(th) + '#' + id); th.undo = (th.undo || 0) + 1; } } }`);
cut('settled: (own, strongest) => noiseFor(strongest)','settled: (own, strongest) => noiseFor(strongest) * (SET.luck ?? 1)');
const E=new Function(src+fs.readFileSync('../v21/tests.js','utf8')+';return {PUZZLES,FRESH,FAMILIES,newMap,runPass,share,solve,isRight,setRule:r=>{R=r;SET.decay=r.calm?0:.01;SET.luck=r.calm?.25:1}}')();
const {ask,stats}=await lm('q06',1);const model=(m,g,x=80)=>ask(m,g,x);Object.defineProperty(model,'id',{value:'x'});
const RULES={calm:{calm:true},'calm+reach':{calm:true,local:true,far:true},'calm+local':{calm:true,local:true},'as is':{},quarter:{quarter:true},alarm:{quarter:true,alarm:true},comfort:{quarter:true,comfort:true},local:{local:true},all:{local:true,alarm:true,comfort:true},'all+far':{local:true,alarm:true,comfort:true,far:true},far:{local:true,far:true},patience:{quarter:true,patience:true}};
const tr=E.PUZZLES.filter(p=>p.family!=='late'),p2=tr.filter(p=>p.family!=='place'),sets={practised:p2,forgotten:tr.filter(p=>p.family==='place'),stories:E.FRESH.filter(p=>p.family!=='late'&&p.family!=='place'),never:[...E.PUZZLES,...E.FRESH].filter(p=>p.family==='late')};
for(const s of seeds)for(const name of rules){E.setRule(RULES[name]);const m=E.newMap(s),o={rule:name,seed:s};
 const test=async ps=>{const c=JSON.parse(JSON.stringify(m)),g=[];for(const [i,p] of ps.entries()){c.puzzlesSeen=5000+i;g.push(await E.solve(c,p,model,{learning:false}))}return g};
 for(let i=0;i<P;i++)await E.runPass(m,tr,model);o.before=E.share(await test(sets.forgotten));for(let i=0;i<P;i++)await E.runPass(m,p2,model);
 for(const k in sets){const g=await test(sets[k]);o[k]=E.share(g);if(k==='practised')o.steps=g.reduce((a,t)=>a+t.steps,0)/g.length}
 o.calls=stats.calls;o.ms=Math.round(stats.ms/Math.max(1,stats.calls));fs.appendFileSync('real.jsonl',JSON.stringify(o)+'\n');console.log(JSON.stringify(o))}
process.exit(0)
