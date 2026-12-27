const A=require('./base16.js'),B=A.v15();let diff=0,n=0;const t0=Date.now();let tb=0;
for(const s of [1,2]){const a=A.newMap(s),b=B.newMap(s);for(let i=0;i<4;i++){const x=A.runPass(a,A.PRACTICE);const t=Date.now();const y=B.runPass(b,B.PRACTICE);tb+=Date.now()-t;x.forEach((r,k)=>{n++;if(r.answer!==y[k].answer||r.lines.map(l=>l.sentence).join()!==y[k].lines.map(l=>l.sentence).join())diff++})}
if(JSON.stringify(a.links)!==JSON.stringify(b.links))console.log('links differ')}
console.log(n,'threads, differ:',diff,'ms new',Date.now()-t0-tb,'old',tb);
