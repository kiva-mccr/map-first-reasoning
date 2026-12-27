// which suspects? switches applied by patching the engine text
const fs=require('fs'),par=require('./par.js');
const src=fs.readFileSync(__dirname+'/engine16.final.js','utf8');
function load(edits){let s=src;for(const [a,b] of edits||[]){if(!s.includes(a))throw Error('missing '+a);s=s.split(a).join(b)}
 return new Function(s+';return {SET,PRACTICE,OLD,HELD,newMap,solve,runPass,isRight,average,startThread,hop,restedOn,T}')()}
const words="[...new Set(p.ask.toLowerCase().match(/[a-z]+/g))]";
const idle="map.resting.includes(id)";
const C={
 'as is':{}, 'no luck when tested':{testNoise:'none'}, 'no luck at all':{noise:'none'},
 'no fading':{set:{decay:0}}, 'full blame':{set:{earlyBlame:1}}, 'no blame':{set:{earlyBlame:0}},
 '4 idle steps out':{edits:[[`TO.filter(id => !${idle})`,`TO.filter(id => !${idle} && !['goal','split','need','check'].includes(id))`]]},
 'told the kind (cheat)':{edits:[[words,"[p.family.toLowerCase()]"]]},
 'sees last 2 steps':{edits:[["last: 'start', hops: []","last: 'start', hops: [], prev: ''"]],skip:1},
 'one kind at a time':{alone:1}
};
delete C['sees last 2 steps'];
module.exports={load};
if(require.main===module||process.argv[2]==='w')par(__filename,C,[1,2,3,4,5,6,7,8],(s,c)=>{
 const A=load(c.edits);Object.assign(A.SET,c.set);const old=new Set(A.OLD.map(p=>p.id)),avg=A.average;
 const groups=c.alone?[...new Set(A.PRACTICE.map(p=>p.family))].map(f=>A.PRACTICE.filter(p=>p.family===f)):[A.PRACTICE];
 const hard=[],h1=[],h5=[],easy=[],same=[],again=[],story=[];
 for(const g of groups){const m=A.newMap(s),last={};let r;
  for(let i=0;i<15;i++){r=A.runPass(m,g,{noise:c.noise});for(const t of r){const ok=A.isRight(t),k=t.puzzle.id,route=t.hops.map(h=>h.link).join();if(last[k]){again.push(+!ok);if(!ok)same.push(+(last[k]===route))}last[k]=ok?null:route;const H=!old.has(k);if(H&&i==0)h1.push(+ok);if(H&&i==4)h5.push(+ok)}}
  g.forEach((p,i)=>{m.puzzlesSeen=5e5+i;const ok=+A.isRight(A.solve(m,p,{learning:false,noise:c.testNoise??c.noise}));(old.has(p.id)?easy:hard).push(ok)});
  A.HELD('story').filter(p=>g.some(q=>q.family===p.family)).forEach((p,i)=>{m.puzzlesSeen=6e5+i;story.push(+A.isRight(A.solve(m,p,{learning:false,noise:c.testNoise??c.noise})))});}
 return {pass1:avg(h1),pass5:avg(h5),harder:avg(hard),easy:avg(easy),story:avg(story),wrongAgain:avg(again),sameRoute:avg(same)}});
