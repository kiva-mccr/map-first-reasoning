const par=require('./par.js');let load;{const s=process.argv[2];process.argv[2]='x';load=require('./w1.js').load;process.argv[2]=s}
const nf="const noiseFor = strength => Math.max(SET.noiseFloor, 1 - strength);",Q=[nf,"const noiseFor = strength => .25 * Math.max(SET.noiseFloor, 1 - strength);"];
// near: habits that were possible at a choice this puzzle went through (links), and, for the words of this question, the same steps
const near=[["  const used = new Set(), changes = {}","  const nearL = new Set(), nearW = new Set(); if (!SET.rivals || right) th.hops.forEach(h => h.options.forEach(o => { if (SET.rivals && h.link.endsWith('>' + o.id)) return; nearL.add(h.link.split('>')[0] + '>' + o.id); askWords(th.puzzle).forEach(w => nearW.add(w + '>' + o.id)); }));\n  const used = new Set(), changes = {}"],
 ["before + push - SET.decay * before","before + push - (nearL.has(id) && !SET.wordsOnly ? SET.near : 0) * before"],["s + push - SET.decay * s","s + push - (nearW.has(key) ? SET.near : 0) * s"]];
const C={'today':{},'no fade':{d:0}};
for(const r of [.01,.03,.1])C['similar '+r]={near:r};for(const r of [.03,.1,.2])C['similar, beaten only '+r]={near:r,rivals:1};
if(process.env.FINAL){for(const k in C)delete C[k];const N=JSON.parse(process.env.FINAL);C['today']={};C['no fade']={d:0};C['no fade, 1/4 luck']={d:0,q:1};for(const [k,v] of Object.entries(N)){C[k]=v;C[k+', 1/4 luck']={...v,q:1}}}
const S0=+(process.env.S0||301),N=+(process.env.N||8);
par(__filename,C,Array.from({length:N},(_,i)=>S0+i),(s,c)=>{const A=load([...(c.near?near:[]),...(c.q?[Q]:[])]);Object.assign(A.SET,{near:c.near,rivals:c.rivals,wordsOnly:c.wo},c.d!==undefined?{decay:c.d}:{});const avg=A.average,ok=t=>+A.isRight(t),old=new Set(A.OLD.map(p=>p.id)),m=A.newMap(s),o={};
 const probe=(ps,n)=>avg(ps.map((p,i)=>{const k=m.puzzlesSeen;m.puzzlesSeen=n+i;const x=ok(A.solve(m,p,{learning:false}));m.puzzlesSeen=k;return x}));let r;
 for(let i=0;i<15;i++){r=A.runPass(m,A.PRACTICE);if(i==4)o.p5=avg(r.filter(t=>!old.has(t.puzzle.id)).map(ok))}
 o.harder=probe(A.PRACTICE.filter(p=>!old.has(p.id)),5e5);o.easy=probe(A.OLD,5e5);o.story=probe(A.HELD('story'),6e5);
 const gone=new Set(['chaser','giver','cause','next']),G=A.PRACTICE.filter(p=>gone.has(p.family)),rest=A.PRACTICE.filter(p=>!gone.has(p.family));o.before=probe(G,7e5);for(let i=0;i<8;i++)A.runPass(m,rest);o.after=probe(G,7e5);
 const ch=A.PRACTICE.filter(p=>p.family==='chaser'),other=p=>ch.find(q=>q.story[0][0]!==p.story[0][0]&&q.id.slice(0,-1)===p.id.slice(0,-1)).answer,flip=A.OLD.map(p=>p.family==='chaser'?{...p,answer:other(p)}:p);
 const n=A.newMap(s);for(let i=0;i<20;i++)A.runPass(n,A.OLD);for(let i=0;i<4;i++){const q=A.runPass(n,flip),v=avg(q.filter(t=>t.puzzle.family==='chaser').map(ok));if(i==0)o.flip1=v;if(i==1)o.flip2=v;if(i==3)o.flip4=v}return o});
