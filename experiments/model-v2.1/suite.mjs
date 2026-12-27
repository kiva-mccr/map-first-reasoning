import fs from 'fs';import {lm} from './lm.mjs';
const [,,name='l1b',T='2',ids='',maps]=process.argv;let tests=fs.readFileSync('tests.js','utf8');if(maps)tests=tests.replace(/TEST_MAPS = \d+/,'TEST_MAPS = '+maps);
const E=new Function(fs.readFileSync('engine.js','utf8')+tests+';return {TESTS,PUZZLES,FRESH,FAMILIES,raise,share,isRight,saveMap}')();
const {ask,stats}=await lm(name,+T);const model=(m,g,x=80)=>ask(m,g,x);Object.defineProperty(model,'id',{value:name});let last=0;
const note=t=>{if(Date.now()-last>15000){last=Date.now();fs.writeFileSync(`note-${name}.txt`,t+' '+JSON.stringify(stats))}};
for(const t of E.TESTS){if(ids&&!ids.split(',').includes(t.id))continue;const a=Date.now(),o=await t.run(model,note);console.log(`${o.pass===null?'RECORDED':o.pass?'PASS':'FAIL'} ${t.name}: ${o.says}`+(o.bars||[]).map(([n,v])=>` ${n} ${Math.round(v*100)}%.`).join('')+` [${((Date.now()-a)/1000)|0}s]`);
if(t.id==='learning'){for(let s=1;s<=(maps||2);s++){const {passes,map}=await E.raise(s,E.PUZZLES,model);passes.forEach((r,i)=>console.log('  map',s,'pass',i+1,Math.round(100*E.share(r)),Object.keys(E.FAMILIES).map(f=>f+' '+Math.round(100*E.share(r.filter(x=>x.puzzle.family===f)))).join(' '),'hops',r.reduce((a,x)=>a+x.hops.length,0)));fs.writeFileSync(`map-${name}-${s}.json`,E.saveMap(map))}}}
console.log(JSON.stringify(stats));process.exit(0)
