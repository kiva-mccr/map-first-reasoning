import fs from 'fs';import {lm} from './lm.mjs';
const t=fs.readFileSync('../v21/tests.js','utf8'),src=fs.readFileSync('../v21/engine.js','utf8');
let b=fs.readFileSync('real3.mjs','utf8');const i=b.indexOf("let src="),j=b.indexOf("const E=new Function");
const patched=new Function('fs',b.slice(i,j)+';return src')(fs);
const mk=s=>new Function(s+t+';return {PUZZLES,FRESH,newMap,runPass,saveMap,alone,sameAnswer}')();
const {ask}=await lm('q06',1);const model=(m,g,x=80)=>ask(m,g,x);Object.defineProperty(model,'id',{value:'x'});
const A=mk(src),B=mk(patched),a=A.newMap(1),c=B.newMap(1);for(let k=0;k<2;k++){await A.runPass(a,A.PUZZLES,model);await B.runPass(c,B.PUZZLES,model)}
const S=m=>JSON.stringify([m.links,m.words,m.mistakes,m.wordRecord,m.routes]);console.log('switched off equals 2.1:',S(a)===S(c));
const tr=A.PUZZLES,sets={practised:tr.filter(p=>!['late','place'].includes(p.family)),forgotten:tr.filter(p=>p.family==='place'),stories:A.FRESH.filter(p=>!['late','place'].includes(p.family)),never:[...tr,...A.FRESH].filter(p=>p.family==='late')};
for(const k in sets){const r=[0,0];for(const p of sets[k])for(const z of [0,1])r[z]+=+A.sameAnswer(await A.alone(p,model,!!z),p.answer);console.log('model alone',k,sets[k].length,r.map(x=>(x/sets[k].length).toFixed(2)).join(' '))}process.exit(0)
