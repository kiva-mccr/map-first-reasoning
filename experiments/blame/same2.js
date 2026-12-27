const L=require('./lab.js'),B=require('./base16.js').v15();let n=0,d=0,t=Date.now(),tl=0;
for(const s of [1,2]){const a=L.newMap(s),b=B.newMap(s);for(let i=0;i<4;i++){t=Date.now();const x=L.pass(a,L.PRACTICE,{shape:false});tl+=Date.now()-t;const y=B.runPass(b,B.PRACTICE);x.forEach((r,k)=>{n++;if(r.lines.map(l=>l.sentence).join()!==y[k].lines.map(l=>l.sentence).join())d++})}
}
console.log(n,'differ',d,'ms/pass',tl/8)
