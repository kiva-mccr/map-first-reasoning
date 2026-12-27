import fs from 'fs';import {getLlama,LlamaGrammar,LlamaCompletion} from 'node-llama-cpp';
// stand-in for the browser model: same prompts, same grammar text, greedy; answers kept on disk
export async function lm(name='l1b',T=4){const f=`/tmp/work/v20/cache-${name}.jsonl`,cache=new Map();if(fs.existsSync(f))for(const l of fs.readFileSync(f,'utf8').split('\n')){if(l)try{const[k,v]=JSON.parse(l);cache.set(k,v)}catch{}}
 let c,model,llama,seq;const stats={calls:0,hits:0,ms:0};
 async function boot(){llama=await getLlama({gpu:false,build:'never',maxThreads:T,logLevel:'error'});model=await llama.loadModel({modelPath:`/tmp/model/gguf/${name}.gguf`});seq=(await model.createContext({contextSize:2048,threads:T})).getSequence();c=new LlamaCompletion({contextSequence:seq})}
 const fmt=ms=>name[0]==='l'?ms.map(m=>`<|start_header_id|>${m.role}<|end_header_id|>\n\n${m.content}<|eot_id|>`).join('')+'<|start_header_id|>assistant<|end_header_id|>\n\n':ms.map(m=>`<|im_start|>${m.role}\n${m.content}<|im_end|>\n`).join('')+'<|im_start|>assistant\n<think>\n\n</think>\n\n';
 async function ask(ms,grammar,max=80){const k=JSON.stringify([ms,grammar??'',max]);if(cache.has(k)){stats.hits++;return cache.get(k)}if(!c)await boot();const t=Date.now();const out=await c.generateCompletion(model.tokenize(fmt(ms),true),{temperature:0,maxTokens:max,...(grammar?{grammar:new LlamaGrammar(llama,{grammar})}:{})});stats.calls++;stats.ms+=Date.now()-t;cache.set(k,out);fs.appendFileSync(f,JSON.stringify([k,out])+'\n');return out}
 return {ask,stats}}
