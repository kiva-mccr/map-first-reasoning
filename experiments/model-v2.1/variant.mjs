import fs from 'fs';import {lm} from './lm.mjs';
const [,,name,v,seed,passes,T]=process.argv;let src=fs.readFileSync('engine.js','utf8');const opts={};
const cut=(a,b)=>{if(src.split(a).length!==2)throw new Error('anchor '+a);src=src.replace(a,()=>b)};
if(v==='nomist')opts.useMistakes=false;
if(v==='shape'){ // question words that also stand in the story are names, not part of the question's shape
 cut("const askWords = p => [...new Set(p.ask.toLowerCase().match(/[a-z]+/g))];","const shapeOf = p => { const st = new Set(p.story.flatMap(s => s[0].toLowerCase().match(/[a-z]+/g))), w = p.ask.toLowerCase().match(/[a-z]+/g).filter(x => !st.has(x) || SMALL.has(x)); return w; };\nconst askWords = p => [...new Set(shapeOf(p))];");
 cut("p.ask.toLowerCase().replace(/[^a-z ]/g, '') + '|' + link","shapeOf(p).join(' ') + '|' + link");}
const E=new Function(src+fs.readFileSync('tests.js','utf8')+';return {PUZZLES,FRESH,FAMILIES,newMap,runPass,probe,share,loadMap,saveMap,solve}')();
const {ask,stats}=await lm(name,+T);const model=(m,g,x=80)=>ask(m,g,x);Object.defineProperty(model,'id',{value:'x'});
const m=E.newMap(+seed),f=async()=>{const c=E.loadMap(E.saveMap(m)),g=[];for(const [i,p] of E.FRESH.entries()){c.puzzlesSeen=5000+i;g.push(await E.solve(c,p,model,{learning:false,...opts}))}return g};
for(let i=1;i<=+passes;i++){const r=await E.runPass(m,E.PUZZLES,model,opts);let s=`${name} ${v} map ${seed} pass ${i} practised ${Math.round(100*E.share(r))}`;if(i%3===0||i==5){const g=await f();s+=` | FRESH ${Math.round(100*E.share(g))} `+Object.keys(E.FAMILIES).map(k=>k+' '+Math.round(100*E.share(g.filter(x=>x.puzzle.family===k)))).join(' ')}console.log(s+' calls '+stats.calls)}
fs.writeFileSync(`vmap-${name}-${v}-${seed}.json`,E.saveMap(m));process.exit(0)
