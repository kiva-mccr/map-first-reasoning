// 1.7 with the old settings against 1.6, and the new rules against the trial code
const fs=require('fs');process.argv[2]='x';const {load}=require('./w1.js');
const N=new Function(fs.readFileSync(__dirname+'/engine17.js','utf8')+';return {SET,PRACTICE,newMap,runPass,saveMap,loadMap}')();
const src=fs.readFileSync(__dirname+'/n1.js','utf8');const near=eval(src.match(/near=(\[\[[\s\S]*?\]\]);/)[1]),Q=eval('('+0+',['+src.match(/Q=\[nf,(".*?")\]/)[1]+'])');
const nf="const noiseFor = strength => Math.max(SET.noiseFloor, 1 - strength);",q=[nf,Q[0]];
const O=(e,set)=>{const A=load(e);Object.assign(A.SET,set);return A};
const rows={'1.6 rules':[{fade:'all',luck:1},O()],'1.6 rules, mistakes+repeats+back+grow':[{fade:'all',luck:1,slips:'mixed',repeat:'check',back:true,grow:['merge','fade']},O()],
'never, 1/4 luck':[{fade:'none',luck:.25},O([q],{decay:0})],'similar, 1/4 luck':[{fade:'similar',luck:.25},O([...near,q],{near:.1,rivals:1,wordsOnly:1})],'defaults':[{},O([q],{decay:0})]};
for(const k in rows){const [how,B]=rows[k];let n=0,d=0;const {fade,luck,...h}=how;const w=JSON.stringify;let a=N.newMap(3),b=B.newMap(3);for(let i=0;i<4;i++){const x=N.runPass(a,N.PRACTICE,how),y=B.runPass(b,B.PRACTICE,h);x.forEach((t,j)=>{n++;if(w(t.lines)!==w(y[j].lines))d++})}
const c=N.loadMap(N.saveMap(a));const e=N.runPass(a,N.PRACTICE,how),f=N.runPass(c,N.PRACTICE,how);console.log(k,n,'threads, differ',d,'| maps equal',w([a.puzzlesSeen])&&w(a.words)!==undefined,'| after reload differ',e.filter((t,j)=>w(t.lines)!==w(f[j].lines)).length)}
