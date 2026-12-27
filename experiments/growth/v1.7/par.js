// run jobs over seeds on 4 processes: node par.js file.js  (file exports {configs, job(seed,cfg)->object of numbers})
const cp=require('child_process');
module.exports=function(file,configs,seeds,job){
 if(process.argv[2]==='w'){const [,,,i,n]=process.argv;const out=[];seeds.forEach((s,k)=>{if(k%n==i)for(const c in configs)out.push([c,s,job(s,configs[c])])});process.send(out,()=>process.exit());return}
 const n=4,all=[];let left=n;for(let i=0;i<n;i++){const p=cp.fork(file,['w',i,n]);p.on('message',m=>all.push(...m));p.on('exit',()=>{if(--left)return;
 require('fs').writeFileSync(file.replace('.js','.json'),JSON.stringify(all));
 for(const c in configs){const r=all.filter(x=>x[0]===c).map(x=>x[2]),keys=[...new Set(r.flatMap(Object.keys))];const f=k=>{const v=r.map(x=>x[k]??0),m=v.reduce((a,b)=>a+b,0)/v.length,se=Math.sqrt(v.reduce((a,b)=>a+(b-m)**2,0)/v.length/v.length);return `${k} ${m.toFixed(3)}±${se.toFixed(3)}`};console.log(c.padEnd(26),keys.map(f).join('  '))}})}}
