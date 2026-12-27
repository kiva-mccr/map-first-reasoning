// node bench.js set seedFrom nSeeds : every rule gets the same schedule. Indicator puzzles were fixed before any result was seen.
const L=require('./lab.js'),cp=require('child_process'),sets=require('./configs.js');
const NEVER=['nest','drop','least'],FORGET=['chaser','giver','cause','next'];
const [,,set,from='1',n='8',w]=process.argv;const cfg=sets[set],R=x=>x.length?L.average(x.map(t=>+L.isRight(t))):0;
const old=new Set(L.OLD);const tr=L.PRACTICE.filter(p=>!NEVER.includes(p.family)),p1=tr,p2=tr.filter(p=>!FORGET.includes(p.family));
const never=L.PUZZLES.filter(p=>NEVER.includes(p.family)&&(!p.held||p.held==='story')),story=L.HELD('story').filter(p=>!NEVER.includes(p.family)&&!FORGET.includes(p.family)),forgot=tr.filter(p=>FORGET.includes(p.family));
const steps=th=>(th.steps||th.hops.length)+(th.extra||0);
function job(seed,c){const m=L.newMap(seed);let cost=0;const o={};
 for(let i=0;i<8;i++){const r=L.pass(m,p1,c);cost+=r.reduce((a,t)=>a+steps(t),0);if(i===3)o.pass4=R(r)}
 o.fBefore=R(L.probe(m,forgot,c));for(let i=0;i<8;i++){const r=L.pass(m,p2,c);cost+=r.reduce((a,t)=>a+steps(t),0)}
 const e=L.probe(m,p2,c);o.easy=R(e.filter(t=>old.has(t.puzzle)));o.hard=R(e.filter(t=>!old.has(t.puzzle)));o.story=R(L.probe(m,story,c));o.word=R(L.probe(m,L.HELD('wording'),c));o.mix=R(L.probe(m,L.HELD('mix'),c));o.never=R(L.probe(m,never,c));o.forgot=R(L.probe(m,forgot,c));
 o.all=(o.easy+o.hard+o.story+o.mix+o.never+o.forgot)/6;o.kstep=cost/1000;o.tstep=L.average(e.map(steps));return o}
if(w!==undefined){const out=[];let k=0;for(const c in cfg)for(let s=0;s<+n;s++)if(k++%4==w)out.push([c,+from+s,job(+from+s,cfg[c])]);process.send(out,()=>process.exit())}
else{const all=[];let left=4;for(let i=0;i<4;i++)cp.fork(__filename,[set,from,n,i]).on('message',m=>all.push(...m)).on('exit',()=>{if(--left)return;require('fs').writeFileSync(`out-${set}-${from}.json`,JSON.stringify(all));
 const keys=Object.keys(all[0][2]);console.log('rule'.padEnd(24)+keys.map(k=>k.padStart(8)).join(''),' ±all');for(const c in cfg){const r=all.filter(x=>x[0]===c).map(x=>x[2]),b=all.filter(x=>x[0]===Object.keys(cfg)[0]);
 const mean=k=>L.average(r.map(x=>x[k])),m=mean('all'),dv=all.filter(x=>x[0]===c).map(x=>x[2].all-b.find(y=>y[1]===x[1])[2].all),dm=L.average(dv),se=Math.sqrt(L.average(dv.map(x=>(x-dm)**2))/Math.max(1,dv.length-1));
 console.log(c.padEnd(24)+keys.map(k=>(/step/.test(k)?mean(k).toFixed(1):(100*mean(k)).toFixed(0)).padStart(8)).join(''),` ${(100*dm).toFixed(1)}±${(100*se).toFixed(1)}`)}})}
