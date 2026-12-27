// where do wrong answers go wrong, and does it hold with slips and over a long run?
const par=require('./par.js'),L=process.argv[2]==='w'?(()=>{const s=process.argv[2];process.argv[2]='x';const l=require('./w1.js').load;process.argv[2]=s;return l})():require('./w1.js').load;
const nf="const noiseFor = strength => Math.max(SET.noiseFloor, 1 - strength);",luck=k=>[[nf,`const noiseFor = strength => ${k} * Math.max(SET.noiseFloor, 1 - strength);`]];
const C={'as is':{},'no fade':{d:0},'no fade, quarter luck':{d:0,e:luck(.25)},'slips as is':{h:{slips:'mixed'}},'slips no fade':{d:0,h:{slips:'mixed'}},'slips no fade, 1/4 luck':{d:0,e:luck(.25),h:{slips:'mixed'}}};
par(__filename,C,[201,202,203,204,205,206,207,208],(s,c)=>{const A=L(c.e);if(c.d!==undefined)A.SET.decay=c.d;const avg=A.average,ok=t=>+A.isRight(t),m=A.newMap(s),o={};let r;
 for(let i=0;i<30;i++){r=A.runPass(m,A.PRACTICE,c.h);if([0,4,14,29].includes(i))o['p'+(i+1)]=avg(r.map(ok))}
 const w=r.filter(t=>!ok(t)&&t.answer!==null);o.offTop=avg(w.map(t=>+t.hops.some(h=>h.options[0].strength<Math.max(...h.options.map(x=>x.strength))-1e-9)));o.noAns=avg(r.map(t=>+(t.answer===null)));
 o.answers=w.length;return o});
