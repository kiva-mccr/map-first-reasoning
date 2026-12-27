const S={w:1,half:200,calm:.5};
exports.one={
 quarter:{},'full (1.4)':{blame:'all'},'last only':{blame:'last'},
 'ORACLE culprit':{blame:'fatal'},'ORACLE culprit useless':{blame:'fatal',useless:true},'ORACLE all bad':{blame:'truth',useless:true},'ORACLE culprit spread.3':{blame:'fatal',spread:.3,useless:true},
 surprise:{blame:'surprise'},'surprise spread.3':{blame:'surprise',spread:.3},'surprise shared':{blame:'surprise',sharp:false},'surprise shared useless':{blame:'surprise',sharp:false,useless:true},
 weak:{blame:'weak'},'weak spread.3':{blame:'weak',spread:.3},contrast:{blame:'contrast'},
 'replay':{blame:'replay',replay:{tries:3}},'replay blame only':{blame:'replay',replay:{tries:3,credit:false}},
 'fade':{stress:S,noCount:true},'fade+count':{stress:S},'fade no lasting':{stress:{...S,w:.5},noCount:true,perm:.3},'receptor':{receptor:.8},
 'warn':{warn:{max:2,low:.4,drop:.15}}};
const B={blame:'surprise',sharp:false,useless:true},W={max:2,low:.4,drop:.15};
exports.two={quarter:{},B,'B not useless':{...B,useless:false},'B spread.2':{...B,spread:.2},'B floor.1':{...B,floor:.1},'B habit.3':{...B,habit:.3},'B habit0':{...B,habit:0},'B mild':{...B,blame:'mildsurprise'},
 'B receptor.8':{...B,receptor:.8},'B warn':{...B,warn:W},'B warn4':{...B,warn:{max:4,low:.5,drop:.1}},'quarter warn4':{warn:{max:4,low:.5,drop:.1}},'B replay(surprise)':{...B,replay:{tries:2,by:'surprise'}},
 'B fade30':{...B,stress:{w:.33,half:30,calm:1},noCount:true},'B fade300':{...B,stress:{w:.33,half:300,calm:1},noCount:true},'B fade2000':{...B,stress:{w:.33,half:2000,calm:1},noCount:true},
 'B restless':{...B,stress:{luck:.3,half:200,calm:1}},'B comfort':{...B,comfort:{w:1,half:3000}},'B comfort habit.3 warn':{...B,comfort:{w:1,half:3000},habit:.3,warn:W}};
const W4={max:4,low:.5,drop:.1},C={w:1,half:3000};
exports.three={quarter:{},'BWC':{...B,warn:W4,comfort:C},'BWC2':{...B,warn:W4,comfort:{w:2,half:3000}},'QWC (old blame)':{warn:W4,comfort:C},'BWC warn6':{...B,comfort:C,warn:{max:6,low:.6,drop:.05}},'BWC warn8 .02':{...B,comfort:C,warn:{max:8,low:.7,drop:.02}},'BWC spread.2':{...B,spread:.2,warn:W4,comfort:C},'BWC nofade':{...B,warn:W4,comfort:{w:1,half:1e9}},'QC':{comfort:C}};
exports.confirm={quarter:{},'full (1.4)':{blame:'all'},'local blame':B,'alarm':{warn:W4},'random undo':{warn:{max:4,random:.2}},'comfort':{comfort:C},'alarm+comfort':{warn:W4,comfort:C},'local+alarm+comfort':{...B,warn:W4,comfort:C},'local+spread+alarm+comfort':{...B,spread:.2,warn:W4,comfort:C}};
const ALL={...B,warn:W4,comfort:C},far=f=>({...ALL,far:f}),H=3000;
exports.far1={'local+alarm+comfort':ALL,'+same step':far({sameStep:{w:1,half:H}}),'+any question':far({anyAsk:{w:.5,half:300}}),'+blame same step':far({blameStep:{w:.1,half:20}}),'+blame same step long':far({blameStep:{w:.1,half:200}}),'+blame same kind':far({blameKind:{w:.1,half:20}}),'+like questions':far({likeAsk:{w:1}}),'+careful mood':{...ALL,mood:{half:20,full:15,calm:0,careful:.3}},'+restless mood':{...ALL,mood:{half:20,full:15,calm:0,luck:1}}};
exports.far2={quarter:{},'same step alone':{far:{sameStep:{w:1,half:H}}},'like questions alone':{far:{likeAsk:{w:1}}},'comfort alone':{comfort:C},'like+same step':far({likeAsk:{w:1},sameStep:{w:1,half:H}}),'like 2':far({likeAsk:{w:2}})};
const bs=(w,half,x={})=>({blameStep:{w,half,...x}});
exports.far3={ALL,'w.1 h200':far(bs(.1,200)),'w.3 h200':far(bs(.3,200)),'w.1 h800':far(bs(.1,800)),'only answer':far(bs(.1,200,{only:'answer'})),'only not answer':far(bs(.1,200,{only:'rest'})),'answer always held back':far({lateAnswer:.6}),'answer held back more':far({lateAnswer:1.2}),'+like':far({...bs(.1,200),likeAsk:{w:1}})};
exports.confirm2={'current rule':{},'local':B,'alarm':{warn:W4},'comfort':{comfort:C},'reach alone':{...B,far:bs(.1,200)},'patience alone':{far:{lateAnswer:1.2}},'three':ALL,'three+reach':far(bs(.1,200)),'three+patience':far({lateAnswer:1.2}),'comfort+reach':{...B,comfort:C,far:bs(.1,200)}};
const cm=o=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k,{...v,calm:.25}]));
exports.calm=cm({'1.7 start (calm)':{},'local':B,'alarm':{warn:W4},'comfort':{comfort:C},'patience':{far:{lateAnswer:1.2}},'reach':{...B,far:bs(.1,200)},'three':ALL,'three+reach':far(bs(.1,200)),'three+patience':far({lateAnswer:1.2}),'alarm+patience':{warn:W4,far:{lateAnswer:1.2}}});
exports.calm2=cm({'1.7 start (calm)':{},'reach, quarter blame':{far:bs(.1,200)},'local+reach':{...B,far:bs(.1,200)},'local+reach not answer':{...B,far:bs(.1,200,{only:'rest'})},'local+reach only answer':{...B,far:bs(.1,200,{only:'answer'})},'local+alarm+reach':{...B,warn:W4,far:bs(.1,200)},'random undo':{warn:{max:4,random:.2}}});
