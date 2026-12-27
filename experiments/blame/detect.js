const L=require('./lab.js'),cp=require('child_process');const find=['first','last','surprise','mildsurprise','unsure','weak','rare','contrast'];
if(process.argv[2]){const s0=+process.argv[2],o={};const add=(g,k,v)=>{const x=(o[g]??={})[k]??=[0,0];x[0]+=v;x[1]++};
for(const s of [s0,s0+4,s0+8]){const m=L.newMap(s);for(let i=0;i<8;i++)L.pass(m,L.PRACTICE,{},i<2?null:th=>{const p=th.puzzle,g=L.OLD.includes(p)?'easy':'harder';
 const a=L.askOf(p,1),right=L.isRight(th);const w=L.ids(th);
 if(right){return}const d=L.dists(th),K=th.hops.length;let fat=th.hops.findIndex((h,i)=>d[i+1]===Infinity);if(fat<0)fat=K-1;
 add(g,'culprit is last step',+(fat===K-1));add(g,'steps',K);add(g,'random',1/K);
 for(const f of find){const v=L.FIND[f](m,a,th),mx=Math.max(...v),k=v.lastIndexOf(mx);add(g,f,+(k===fat));if(fat<K-1)add(g+' culprit early',f,+(k===fat))}
 if(fat<K-1)add(g+' culprit early','random',1/K);
 for(const by of [undefined,'surprise']){}
 })}
process.send(o);}
else{const all={};let left=4;for(let i=1;i<=4;i++)cp.fork(__filename,[i]).on('message',o=>{for(const g in o)for(const k in o[g]){const x=(all[g]??={})[k]??=[0,0];x[0]+=o[g][k][0];x[1]+=o[g][k][1]}}).on('exit',()=>{if(!--left)for(const g in all)console.log(g,all[g].random[1],Object.entries(all[g]).map(([k,x])=>k+' '+(x[0]/x[1]).toFixed(2)).join(' | '))})}
