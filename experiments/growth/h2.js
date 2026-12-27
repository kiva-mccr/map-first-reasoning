const A=require('./base16.js'),par=require('./par.js');const avg=A.average,R=x=>avg(x.map(y=>+A.isRight(y)));
const S={slips:'mixed'};
const all={ diff:{'once':S,'check':{...S,repeat:'check'},'always':{...S,repeat:'always'},'noise-set':{...S,repeat:'noisy'},'check+back in practice':{...S,repeat:'check',P:{back:true}},'once+back in practice':{...S,P:{back:true}},'loose once':{slips:'loose'},'loose check':{slips:'loose',repeat:'check'},'stuck once':{slips:'stuck'},'stuck check':{slips:'stuck',repeat:'check'}},
 grow:{'fixed':{},'merge':{grow:['merge','fade']},'split':{grow:['split','fade']},'specialise':{grow:['specialise','fade']},'all four':{grow:A.MOVES},'all, no gate':{grow:A.MOVES,gate:false},'slips merge':{...S,grow:['merge','fade']},'slips check+merge':{...S,repeat:'check',grow:['merge','fade']}} };
all.err={'fixed':{},'split by errors .3/.02':{grow:['split','fade'],set:{splitErrors:.3}},'split by errors .3/.06':{grow:['split','fade'],set:{splitErrors:.3,splitMargin:.06}},'merge+split .3/.06':{grow:['merge','split','fade'],set:{splitErrors:.3,splitMargin:.06}},'merge':{grow:['merge','fade']}};
all.trb={'once':S,'check':{...S,repeat:'check'},'trouble .25':{...S,repeat:'trouble'},'trouble 1':{...S,repeat:'trouble',trouble:1},'check back':{...S,repeat:'check',back:0}};delete all.trb['check back'];
const set=process.env.SET_;
par(__filename,all[set],Array.from({length:12},(_,i)=>i+21),(s,c)=>{Object.assign(A.SET,{splitErrors:0,splitMargin:undefined},c.set);const m=A.newMap(s),{P,...q}=c;let r,cost=0;for(let i=0;i<15;i++){r=A.runPass(m,A.PRACTICE,{...q,...P});cost+=avg(r.map(x=>x.calls))/15}
 const old=new Set(A.OLD),F=r.map(x=>x.first??x),seen=m.puzzlesSeen;
 const probe=(ps,h)=>ps.map((p,i)=>{m.puzzlesSeen=500000+i;return A.solve(m,p,{...h,learning:false})});
 const held=k=>probe(A.HELD(k),q),st=held('story'),pr=probe(A.PRACTICE,q),b=probe(A.HELD('story'),{...q,back:true}),t=probe(A.HELD('story'),{...q,retry:true});
 const n=k=>m.log.filter(x=>x.move===k).length;
 return {harder:R(pr.filter(x=>!old.has(x.puzzle))),easy:R(pr.filter(x=>old.has(x.puzzle))),story:R(st),wording:R(held('wording')),mix:R(held('mix')),calls:avg(pr.map(x=>x.calls)),storyBack:R(b),backCalls:avg(b.map(x=>x.calls)),storyRetry:R(t),retryCalls:avg(t.map(x=>x.calls)),practiceCalls:cost,grown:m.grown.length,mg:n('merge'),sp:n('split'),sc:n('specialise'),fd:n('fade')}});
