const par=require('./par.js'),{load}=require('./w1.js');
const nf="const noiseFor = strength => Math.max(SET.noiseFloor, 1 - strength);",luck=k=>[[nf,`const noiseFor = strength => ${k} * Math.max(SET.noiseFloor, 1 - strength);`]];
const C={'as is':{},'fade 1/5':{d:.002},'fade 1/10':{d:.001},'no fade':{d:0},'half luck':{e:luck(.5)},'quarter luck':{e:luck(.25)},'fade 1/10, half luck':{d:.001,e:luck(.5)},'no fade, half luck':{d:0,e:luck(.5)},'no fade, quarter luck':{d:0,e:luck(.25)},'fade 1/10, quarter luck':{d:.001,e:luck(.25)}};
par(__filename,C,[101,102,103,104,105,106,107,108,109,110,111,112],(s,c)=>{const A=load(c.e);if(c.d!==undefined)A.SET.decay=c.d;const avg=A.average,ok=t=>+A.isRight(t),old=new Set(A.OLD.map(p=>p.id));
 const m=A.newMap(s),last={},again=[],same=[],p5=[];let r,wr=0,early=0;const top=[];
 for(let i=0;i<15;i++){r=A.runPass(m,A.PRACTICE);for(const t of r){const k=t.puzzle.id,route=t.hops.map(h=>h.link).join();if(last[k]){again.push(1-ok(t));if(!ok(t))same.push(+(last[k]===route))}last[k]=ok(t)?null:route;if(i===4&&!old.has(k))p5.push(ok(t));if(i>11)t.hops.forEach(h=>top.push(Math.max(...h.options.map(o=>o.strength))))}}
 const probe=(ps,n)=>avg(ps.map((p,i)=>{const k=m.puzzlesSeen;m.puzzlesSeen=n+i;const x=ok(A.solve(m,p,{learning:false}));m.puzzlesSeen=k;return x}));
 const o={pass5:avg(p5),harder:probe(A.PRACTICE.filter(p=>!old.has(p.id)),5e5),easy:probe(A.OLD,5e5),story:probe(A.HELD('story'),6e5),wording:probe(A.HELD('wording'),6e5),mix:probe(A.HELD('mix'),6e5),again:avg(again),same:avg(same),sure:avg(top)};
 // trained then left out: families practised above, then 8 passes without them
 const gone=new Set(['chaser','giver','cause','next']),G=A.PRACTICE.filter(p=>gone.has(p.family)),rest=A.PRACTICE.filter(p=>!gone.has(p.family));o.goneBefore=probe(G,7e5);for(let i=0;i<8;i++)A.runPass(m,rest);o.goneAfter=probe(G,7e5);
 // change of rules, as in the page's test
 const ch=A.PRACTICE.filter(p=>p.family==='chaser'),other=p=>ch.find(q=>q.story[0][0]!==p.story[0][0]&&q.id.slice(0,-1)===p.id.slice(0,-1)).answer,flip=A.OLD.map(p=>p.family==='chaser'?{...p,answer:other(p)}:p);
 const n=A.newMap(s);for(let i=0;i<20;i++)A.runPass(n,A.OLD);let q;for(let i=0;i<10;i++){q=A.runPass(n,flip)}o.change10=avg(q.filter(t=>t.puzzle.family==='chaser').map(ok));return o});
