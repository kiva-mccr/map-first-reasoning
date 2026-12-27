// Fast copy of the 1.5 engine with swappable blame. rule 'quarter' must match engine15 exactly (see same2.js).
const E=new Function(require('fs').readFileSync(__dirname+'/engine15.js','utf8')+';return {SET,T,TO,LINK_IDS,PUZZLES,PRACTICE,OLD,HARDER,HELD,fill,needsMet,startThread,newMap,rank,chance,shuffled,linkPull,winShare,wordStart,restedOn,average,isRight,lower}')();
const {SET,T,TO,LINK_IDS,chance,rank,linkPull,winShare,wordStart,restedOn,average,isRight,lower}=E;
const LI=Object.fromEntries(LINK_IDS.map((x,i)=>[x,i]));
const SMALL=new Set('the a an is are was were of in at to and there then back went it one which where what who did'.split(' '));
const memo=new Map();
function askOf(p,shape){const k='ask'+shape;if(p[k])return p[k];let w=p.ask.toLowerCase().match(/[a-z]+/g);if(shape){const st=new Set(p.story.flatMap(s=>s[0].toLowerCase().match(/[a-z]+/g)));w=w.filter(x=>!st.has(x)||SMALL.has(x))}
 const out={words:[...new Set(w)],key:shape?w.join(' '):p.ask.toLowerCase().replace(/[^a-z ]/g,'')};Object.defineProperty(p,k,{value:out});return out}
const fillMemo=new WeakMap();
const keyOf=th=>th.key??=th.lines.map(l=>l.label).join('~');
function nexts(th){let m=fillMemo.get(th.puzzle);if(!m)fillMemo.set(th.puzzle,m=new Map());const k=keyOf(th);let r=m.get(k);if(!r){r=[];for(const id of TO)if(E.needsMet(T[id],th.lines)){const f=E.fill(T[id],th);if(f)r.push([id,f])}m.set(k,r)}return r}
const lineOf=(th,id,f)=>({n:th.lines.length+1,label:f.label,template:id,sentence:f.sentence,kind:T[id].makes,fillers:f.fillers,from:f.from});
// nearest right answer (ground truth, never shown to the map)
const distMemo=new WeakMap();
function dist(th){let m=distMemo.get(th.puzzle);if(!m)distMemo.set(th.puzzle,m=new Map());const k0=keyOf(th);if(m.has(k0))return m.get(k0);
 const goal=lower(th.puzzle.answer);let level=[{puzzle:th.puzzle,lines:th.lines}],seen=new Set(),out=Infinity;
 outer:for(let d=1;d<=12&&level.length;d++){const nx=[];for(const s of level)for(const [id,f] of nexts(s)){if(id==='answer'){if(lower(f.fillers[0].words)===goal){out=d;break outer}continue}
  const u={puzzle:s.puzzle,lines:[...s.lines,lineOf(s,id,f)]},k=keyOf(u);if(!seen.has(k)){seen.add(k);nx.push(u)}}level=nx;if(seen.size>4000)break}
 m.set(k0,out);return out}
const prefix=(th,k)=>({puzzle:th.puzzle,lines:th.lines.slice(0,th.base+k)});
// distances after 0..K steps
const dists=th=>{const o=[];for(let k=0;k<=th.hops.length;k++){const end=th.lines[th.base+k-1];o.push(k&&end.kind==='answer'?(isRight(th)?0:Infinity):dist(prefix(th,k)))}return o};
// --- hormone levels: map.h[key]=[level,time]; they halve every `half` puzzles
const lvl=(map,k,half)=>{const h=map.h[k];return h?h[0]*Math.pow(.5,(map.t-h[1])/half):0};
const addLvl=(map,k,x,half,cap=12)=>{map.h[k]=[Math.max(0,Math.min(cap,lvl(map,k,half)+x)),map.t]};
// --- the critic: how often threads that passed this point ended right, from general to specific
const cKeys=(ask,ids)=>{const n=ids.length,last=ids[n-1]??'start',pair=(ids[n-2]??'start')+'>'+last;return ['g'+last,'p'+pair,'a'+ask+'|'+pair,'r'+ask+'|'+ids.join('>')]};
function value(map,ask,ids,c=2){let v=.5;for(const k of cKeys(ask,ids)){const r=map.c[k];if(r)v=(r[0]+c*v)/(r[1]+c)}return v}
function newMap(seed){const m=E.newMap(seed);m.h={};m.t=0;m.wt={};m.lt={};m.c={};m.last={};return m}
function like(map,ask,lid){let t=0;for(const [k,wd] of Object.entries(map.asks??={})){if(k===ask.key)continue;const n=ask.words.filter(w=>wd.includes(w)).length;const sim=n/(ask.words.length+wd.length-n);if(sim>.2)t+=sim*lvl(map,'+'+k+'|'+lid,3000)}return t}
function options(map,th,r,ask){const hop=th.hops.length,out=[],st=r.stress;
 for(const [id,filled] of nexts(th)){const lid=th.last+'>'+id,link=map.links[lid];
  const missed=map.mistakes[ask.key+'|'+lid]??0;
  const pull=average(ask.words.map(w=>{const k=w+'>'+id;return (wNow(map,k)+winShare(...(map.wordRecord[k]??[0,0])))/2}));
  let s=(linkNow(map,lid)+pull)/2/(1+missed*SET.mistakeWeight);
  let rest=0;const F=r.far;if(F){ // hormones felt away from the branch that released them; every reach is its own switch
   if(F.sameStep)s*=1+F.sameStep.w*Math.min(1,lvl(map,'+'+ask.key+'|*'+id,F.sameStep.half)/3);          // comfort: the same step for this question, wherever it sits
   if(F.anyAsk)s*=1+F.anyAsk.w*Math.min(1,lvl(map,'+*|'+id,F.anyAsk.half)/3);                             // comfort: the same step for any question
   if(F.lateAnswer&&id==='answer')s/=1+F.lateAnswer;if(F.blameStep&&(!F.blameStep.only||(F.blameStep.only==='answer')===(id==='answer')))s/=1+F.blameStep.w*lvl(map,'-*|'+id,F.blameStep.half);                                    // blame: the same step for any question
   if(F.blameKind)s/=1+F.blameKind.w*lvl(map,'-kind|'+T[id].makes,F.blameKind.half);                        // blame: every step that writes the same kind of line
   if(F.likeAsk)s*=1+F.likeAsk.w*Math.min(1,like(map,ask,lid)/3)}                                          // comfort: the same link for questions that share words
  if(r.comfort)s*=1+r.comfort.w*Math.min(1,lvl(map,'+'+ask.key+'|'+lid,r.comfort.half)/3);if(st?.luck)rest=Math.min(1,st.luck*lvl(map,ask.key+'|'+lid,st.half));else if(st){s/=1+st.w*lvl(map,ask.key+'|'+lid,st.half);if(st.gw)s/=1+st.gw*lvl(map,lid,st.half)}
  if(th.tabu?.has(keyOf(th)+'#'+id))s*=.02;
  out.push({id,strength:s,rest,draw:chance(map.seed,31,map.puzzlesSeen,hop+(th.undo||0)*20,LI[lid]),filled})}
 if(!out.length)return out;if(r.mood?.luck){const u=Math.min(1,lvl(map,'mood',r.mood.half)/r.mood.full),top=Math.max(...out.map(o=>o.strength)),n=Math.max(.1,1-top)*(1+r.mood.luck*(u-.5));return out.map(o=>({...o,score:o.strength+o.draw*n})).sort((a,b)=>b.score-a.score)}if(r.calm){SET.decay=0;const top=Math.max(...out.map(o=>o.strength)),n=Math.max(.1,1-top)*r.calm;return out.map(o=>({...o,score:o.strength+o.draw*n})).sort((a,b)=>b.score-a.score)}SET.decay=.01;if(!st?.luck)return rank(out);const mx=Math.max(...out.map(o=>o.rest));const top=Math.max(...out.map(o=>o.strength)),n=Math.max(.1,1-top)+mx*.5;return out.map(o=>({...o,score:o.strength+o.draw*n})).sort((a,b)=>b.score-a.score)}
const jump=(th,o)=>{const line=lineOf(th,o.id,o.filled);th.lines.push(line);th.key=undefined;th.hops.push({link:th.last+'>'+o.id,line:line.n,strength:o.strength});th.last=o.id;th.steps=(th.steps||0)+1;if(line.kind==='answer'){th.done=true;th.answer=line.fillers[0].words}else if(th.hops.length>=SET.maxHops)th.done=true};
const cutTo=(th,k)=>{th.lines.length=th.base+k;th.hops.length=k;th.last=k?th.hops[k-1].link.split('>')[1]:'start';th.done=false;th.answer=null;th.key=undefined};
const fade=(s,n)=>n?Math.max(SET.low,s*Math.pow(1-SET.decay,n)):s;
const wNow=(map,k)=>{const s=map.words[k];return s===undefined?wordStart(map,k):fade(s,map.t-map.wt[k])};
const linkNow=(map,id)=>{const l=map.links[id];return (fade(l.strength,map.t-(map.lt[id]??0))+winShare(l.wins,l.uses-(l.eased||0)))/2};
const start=p=>{const th=E.startThread(p);th.base=th.lines.length;return th};
const ids=th=>th.hops.map(h=>h.link.split('>')[1]);
function walk(map,p,r,th=start(p)){const ask=askOf(p,r.shape!==false?1:0);let undos=0;const al=r.mood?.careful?r.mood.careful*Math.min(1,lvl(map,'mood',r.mood.half)/r.mood.full):0;
 while(!th.done){const o=options(map,th,r,ask);if(!o.length){th.done=true;break}
  o.forEach(x=>{x.gap=0});const g=o.length>1?o[0].strength-Math.max(...o.slice(1).map(x=>x.strength)):1;jump(th,o[0]);th.hops.at(-1).gap=g;
  // early warning: expected chance of ending right has collapsed since the start of this step -> undo it and take another way
  if(r.warn&&undos<r.warn.max){const w=ids(th),a=value(map,ask.key,w.slice(0,-1)),b=value(map,ask.key,w);if(o.length>1&&(r.warn.random?chance(map.seed,77,map.puzzlesSeen,th.steps)<r.warn.random:b<r.warn.low+al&&a-b>r.warn.drop-al/4)){r.warn.note?.(th);const k=th.hops.length-1;th.tabu??=new Set();const id=o[0].id;cutTo(th,k);th.tabu.add(keyOf(th)+'#'+id);th.undo=++undos}}}
 return th}
// ---- who gets the blame: each returns a weight 0..1 per step of a wrong thread
const dropsOf=(map,ask,th)=>{const w=ids(th),v=[];for(let k=0;k<w.length;k++)v.push(value(map,ask.key,w.slice(0,k)));v.push(0);return w.map((_,k)=>v[k]-v[k+1])};
const lastOne=th=>th.hops.map((h,i)=>i===th.hops.length-1?1:0);
const pick=a=>{const m=Math.max(...a);const i=a.lastIndexOf(m);return a.map((_,k)=>+(k===i))};
const FIND={
 last:(m,a,th)=>lastOne(th),
 first:(m,a,th)=>th.hops.map((h,i)=>+(i===0)),
 surprise:(m,a,th)=>dropsOf(m,a,th),
 mildsurprise:(m,a,th)=>{const d=dropsOf(m,a,th);return d.map((x,i)=>i===d.length-1?x*.5:x)},
 unsure:(m,a,th)=>th.hops.map(h=>-h.gap),
 weak:(m,a,th)=>th.hops.map(h=>-h.strength),
 rare:(m,a,th)=>th.hops.map(h=>{const l=m.links[h.link];return -winShare(l.wins,l.uses)}),
 contrast:(m,a,th)=>{const good=m.last[a.key];if(!good)return dropsOf(m,a,th);const w=ids(th);let i=0;while(i<w.length&&w[i]===good[i])i++;i=Math.min(i,w.length-1);return w.map((_,k)=>k===i?1:0)},
 truth:(m,a,th)=>{const d=dists(th);return th.hops.map((h,i)=>+(d[i+1]>=d[i]&&d[i]<Infinity))},
 fatal:(m,a,th)=>{const d=dists(th);let i=th.hops.findIndex((h,i)=>d[i+1]===Infinity);if(i<0)i=th.hops.length-1;return th.hops.map((h,k)=>+(k===i))}
};
// replay: go back to a step, try the runner-up there, carry on; first step whose change gives a right ending is the culprit
function replay(map,p,r,th){const ask=askOf(p,r.shape!==false?1:0),K=th.hops.length;let order=[...Array(K).keys()].reverse();
 if(r.replay.by){const s=FIND[r.replay.by](map,ask,th);order=order.sort((x,y)=>s[y]-s[x])}
 let used=0;for(const k of order.slice(0,r.replay.tries)){const t={puzzle:p,base:th.base,lines:th.lines.slice(0,th.base+k),hops:th.hops.slice(0,k),last:k?th.hops[k-1].link.split('>')[1]:'start',done:false,answer:null,tabu:new Set(),undo:k+1};const id=th.hops[k].link.split('>')[1];t.tabu.add(keyOf(t)+'#'+id);
  if(nexts(t).length<2)continue;walk(map,p,{...r,warn:null},t);used+=t.steps||0;if(isRight(t))return {k,t,used}}
 return {k:-1,used}}
function weights(map,th,r,ask,found){const K=th.hops.length;if(r.blame==='quarter'||!r.blame)return th.hops.map(h=>h.link.endsWith('>answer')?1:SET.earlyBlame);if(r.blame==='all')return th.hops.map(()=>1);
 let s;if(found&&found.k>=0)s=th.hops.map((h,i)=>+(i===found.k));else if(r.blame==='replay')return th.hops.map(h=>h.link.endsWith('>answer')?1:SET.earlyBlame);
 else{s=FIND[r.blame](map,ask,th);if(r.sharp!==false&&r.blame!=='truth')s=pick(s);else{s=s.map(x=>Math.max(0,x));const m=Math.max(...s);s=m?s.map(x=>x/m):lastOne(th)}}
 const sp=r.spread??0,fl=r.floor??0;// spreads to neighbours, halving (or whatever) with each step of distance
 return s.map((_,i)=>Math.max(fl,...s.map((x,j)=>x*Math.pow(sp,Math.abs(i-j)))))}
function learn(map,th,r,found){const ask=askOf(th.puzzle,r.shape!==false?1:0),right=isRight(th),rested=restedOn(th),w=ids(th),route=w.join('>'),W=right?null:weights(map,th,r,ask,found);
 const rate=map.routes[route]??.5,surprise=1+Math.abs((right?1:0)-rate),lp=new Map(),wp=new Map(),uses=r.useless&&!right?()=>true:h=>rested.has(h.line);
 th.hops.forEach((h,i)=>{const l=map.links[h.link],q=right?1:W[i];l.uses++;if(right)l.wins++;else if(q*(r.habit??1)<1)l.eased=(l.eased||0)+1-q*(r.habit??1);if(uses(h)){lp.set(h.link,Math.max(lp.get(h.link)??0,q));const to=w[i];wp.set(to,Math.max(wp.get(to)??0,q))}});
 const trust=k=>r.receptor?1-r.receptor*Math.max(0,2*winShare(map.links[k].wins,map.links[k].uses-(map.links[k].eased||0))-1):1;
 const amt=q=>Math.max(-SET.maxChange,Math.min(SET.maxChange,SET.rate*surprise*(right?1:-(r.perm??1))*q));
 for(const [id,q] of lp){const l=map.links[id],b=fade(l.strength,map.t-(map.lt[id]??0)),p=amt(q*(right?1:trust(id)*(r.habit??1)));l.strength=Math.min(SET.high,Math.max(SET.low,b+p-SET.decay*b));map.lt[id]=map.t+1}
 for(const [id,q] of lp){const key=ask.key+'|'+id;if(r.noCount){}else if(right)delete map.mistakes[key];else if(q>0)map.mistakes[key]=(map.mistakes[key]??0)+q*(r.count??1);if(r.comfort&&right)addLvl(map,'+'+key,1,r.comfort.half);
  if(r.stress){const s=r.stress;if(right){if(map.h[key])addLvl(map,key,-s.calm*lvl(map,key,s.half),s.half);if(s.gw&&map.h[id])addLvl(map,id,-s.calm*lvl(map,id,s.half),s.half)}else if(q>0){addLvl(map,key,q,s.half);if(s.gw)addLvl(map,id,q,s.half)}}}
 for(const x of ask.words)for(const id of TO){const k=x+'>'+id;if(map.words[k]===undefined){map.words[k]=wordStart(map,k);map.wt[k]=map.t}}
 const called=new Map();for(const [to,q] of wp)for(const x of ask.words)called.set(x+'>'+to,q);
 for(const [k,q] of called){const rr=map.wordRecord[k]??=[0,0];rr[1]+=q;if(right)rr[0]++}
 for(const [k,q] of called){const s=wNow(map,k);map.words[k]=Math.min(SET.high,Math.max(SET.low,s+amt(q)-SET.decay*s));map.wt[k]=map.t+1}
 map.routes[route]=rate+.3*((right?1:0)-rate);
 if(right)map.last[ask.key]=w;
 for(let k=0;k<=w.length;k++)for(const key of new Set(cKeys(ask.key,w.slice(0,k)))){const c=map.c[key]??=[0,0];c[0]=c[0]*(r.forget??.98)+(+right);c[1]=c[1]*(r.forget??.98)+1}
 if(r.far){const F=r.far;(map.asks??={})[ask.key]=ask.words;for(const [id,q] of lp){const to=id.split('>')[1];if(right){if(F.sameStep)addLvl(map,'+'+ask.key+'|*'+to,1,F.sameStep.half);if(F.anyAsk)addLvl(map,'+*|'+to,1,F.anyAsk.half)}else if(q>0){if(F.blameStep)addLvl(map,'-*|'+to,q,F.blameStep.half);if(F.blameKind)addLvl(map,'-kind|'+T[to].makes,q,F.blameKind.half)}}}
 if(r.mood){const M=r.mood;addLvl(map,'mood',right?-M.calm*lvl(map,'mood',M.half):1,M.half)}
 map.t++;return W}
function solve(map,p,r={},learning=true,note){SET.decay=r.calm?0:.01;const th=walk(map,p,r);
 if(learning){let f=null;if(r.replay&&!isRight(th)){f=replay(map,p,r,th);th.extra=f.used}note?.(th,f);learn(map,th,r,f);if(f?.t&&r.replay.credit!==false)learn(map,f.t,r)}
 map.puzzlesSeen++;return th}
const pass=(map,ps,r,note)=>E.shuffled(ps,map.seed,Math.floor(map.puzzlesSeen/ps.length)).map(p=>solve(map,p,r,true,note));
const probe=(map,ps,r)=>{const keep=map.puzzlesSeen;const o=ps.map((p,i)=>{map.puzzlesSeen=500000+i;
 return solve({...map,h:map.h},p,{...r,stress:r.stress},false)});map.puzzlesSeen=keep;return o};
module.exports={...E,newMap,solve,pass,probe,learn,dists,FIND,askOf,ids,value,restedOn,isRight,average,lvl};
