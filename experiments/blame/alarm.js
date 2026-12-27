const L=require('./lab.js');const o={};const add=(k,v)=>{const x=o[k]??=[0,0];x[0]+=v;x[1]++};
for(const s of [201,202,203,204]){const m=L.newMap(s);let pre;const note=th=>{const d=L.dists(th),k=d.length-1;add('undone step was truly bad',+(d[k]>=d[k-1]));add('undone step was the answer',+(th.done))};
 const r={warn:{max:4,low:.5,drop:.1,note},comfort:{w:1,half:3000}};
 for(let i=0;i<8;i++)L.pass(m,L.PRACTICE,i<2?{...r,warn:{...r.warn,note:null}}:r,i<2?null:th=>{const d=L.dists(th);th.hops.forEach((h,k)=>add('kept step was truly bad',+(d[k+1]>=d[k])));add('undos per puzzle',th.undo||0)})}
for(const k in o)console.log(k,(o[k][0]/o[k][1]).toFixed(3),o[k][1]);
