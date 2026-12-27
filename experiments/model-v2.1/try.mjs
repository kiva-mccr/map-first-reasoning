// scratch only: node try.mjs <model> <variant> <seed> <passes>
import fs from 'fs';import {lm} from './lm.mjs';
const [,,name,v,seed,passes]=process.argv;let src=fs.readFileSync('engine.js','utf8');
const cut=(a,b)=>{if(src.split(a).length!==2)throw new Error('anchor '+a);src=src.replace(a,()=>b)};
if(v!=='base'){
 cut("missed, draw: chance(map.seed, 31","missed, draw: chance(map.seed, 31");
 cut("out.push({ id, strength: (pull === null ? habit : (habit + pull) / 2) / (1 + missed * SET.mistakeWeight)",
 `const rec = (map.asked ??= {})[mistakeKey(th.puzzle, th.last + '>' + id)] ?? [0, 0], base = pull === null ? habit : (habit + pull) / 2, own = winShare(...rec), w = ${v==='blend'?'rec[1] / (rec[1] + 2)':'1 / 3'};
    out.push({ id, strength: ((1 - w) * base + w * own) / (1 + missed * SET.mistakeWeight)`);
 cut("  const called = new Set();","  th.hops.forEach(h => { const r = (map.asked ??= {})[mistakeKey(th.puzzle, h.link)] ??= [0, 0]; r[1]++; if (right && rested.has(h.line)) r[0]++; });\n  const called = new Set();");
}
const E=new Function(src+fs.readFileSync('tests.js','utf8')+';return {PUZZLES,FRESH,FAMILIES,newMap,runPass,share,solve}')();
const {ask,stats}=await lm(name,1);const model=(m,g,x=80)=>ask(m,g,x);Object.defineProperty(model,'id',{value:'x'});
const m=E.newMap(+seed);
const test=async(noise,ps)=>{const c=JSON.parse(JSON.stringify(m)),g=[];for(const [i,p] of ps.entries()){c.puzzlesSeen=5000+i;g.push(await E.solve(c,p,model,{learning:false,noise}))}return g};
const fam=g=>Object.keys(E.FAMILIES).map(k=>k+' '+Math.round(100*E.share(g.filter(x=>x.puzzle.family===k)))).join(' ');
for(let i=1;i<=+passes;i++){const r=await E.runPass(m,E.PUZZLES,model);let s=`${name} ${v} map ${seed} pass ${i} practised ${Math.round(100*E.share(r))} hops ${(r.reduce((a,x)=>a+x.hops.length,0)/48).toFixed(1)}`;
if(i>=3){const a=await test('settled',E.FRESH),b=await test('none',E.FRESH);s+=` | FRESH ${Math.round(100*E.share(a))} calm ${Math.round(100*E.share(b))} (${fam(b)})`}console.log(s+' calls '+stats.calls)}
fs.writeFileSync(`tmap-${name}-${v}-${seed}.json`,JSON.stringify(m));process.exit(0)
