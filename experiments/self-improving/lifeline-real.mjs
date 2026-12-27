// Lifeline as the page runs it, with a real small model on this machine's processor. Needs an llm.mjs with llm(), see README.md.
// node lifeline-real.mjs <folder with llm.mjs> <first seed> <maps> <rounds>
import { read } from '../../parts.mjs'; import { fresh } from './fresh.mjs';
const E=new Function(read('src/engine.js')+'\nreturn {SET,MEM,newMap,saveMap,loadMap,HARDER,OLD,HELD,solveSteps,later,isRight,shuffled}')(); E.SET.fill='memory';
const [,,folder,first,maps,rounds]=process.argv,{llm}=await import(folder+'/llm.mjs'),{ask,stats}=await llm(4,'page'),kinds=['carry','gifts','giver','most','next','kinds'],hard=E.HARDER.filter(p=>kinds.includes(p.family)),mean=a=>a.reduce((x,y)=>x+y,0)/a.length,t0=Date.now();

const held=E.shuffled(fresh().filter(p=>kinds.includes(p.family)),77,0).slice(0,48);
const req=t=>t.asks.reduce((n,a)=>n+a.requests,0), row=l=>({right:+mean(l.map(t=>+E.isRight(t.first??t))).toFixed(3),end:+mean(l.map(t=>+E.isRight(t))).toFixed(3),calls:+mean(l.map(req)).toFixed(2)});
for(let s=+first;s<+first+ +maps;s++){const map=E.newMap(s),how={help:true,helper:'q'};
 const test=async()=>{const c=structuredClone({...map,templates:[]}),r=[];for(const[i,p]of held.entries()){c.puzzlesSeen=1e5+i;r.push(await E.later(E.solveSteps(c,p,{...how,learning:false}),ask))}return row(r)};
 for(let i=1;i<=+rounds;i++){const r=[];for(const p of E.shuffled(hard,s,100+i))r.push(await E.later(E.solveSteps(map,p,how),ask));console.log(JSON.stringify({s,round:i,practised:row(r),fresh:await test(),new:stats.calls,known:stats.hits,t:Math.round((Date.now()-t0)/1000)}))}}
process.exit(0);
