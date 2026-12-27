const fs=require('fs');const load=(f,x)=>new Function(fs.readFileSync(__dirname+'/'+f,'utf8')+`;return {SET,T,TO,PUZZLES,PRACTICE,OLD,HARDER,HELD,FAMILIES,newMap,solve,runPass,isRight,restedOn,startThread,hop,average,saveMap,loadMap,lower${x}}`)();
module.exports=load('engine16.final.js',',awake,find,MOVES,SLIPS,backtrack,grow,mixupsOf,settle');module.exports.v15=()=>load('engine15.js','');
