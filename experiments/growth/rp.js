const A=require('./base16.js'),par=require('./par.js');const avg=A.average;
par(__filename,{once:{repeat:'once'},check:{repeat:'check'},always:{repeat:'always'}},Array.from({length:60},(_,i)=>i+1),(s,c)=>{const h={slips:'mixed',...c},m=A.newMap(s);for(let i=0;i<10;i++)A.runPass(m,A.OLD,h);
const r=A.OLD.map((p,i)=>{m.puzzlesSeen=5000+i;return A.solve(m,p,{...h,learning:false})});const R=x=>avg(x.map(y=>+A.isRight(y)));return{first8:s<9?R(r)*60/8:0,acc:R(r),calls:avg(r.map(x=>x.calls))}});
