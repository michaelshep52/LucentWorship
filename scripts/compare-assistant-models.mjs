import {configurations} from './assistant-model-candidates.mjs';
/** Disposable, local-only model rehearsal. Never reads or writes a Lucent profile. */
import {spawn,execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {readFile,writeFile,mkdir,stat} from 'node:fs/promises';
import {createReadStream,createWriteStream} from 'node:fs';
import {createHash,randomBytes} from 'node:crypto';
import {resolve} from 'node:path';
import {totalmem} from 'node:os';
import net from 'node:net';
import {setTimeout as pause} from 'node:timers/promises';
import {scoreAssistantCase} from './assistant-comparison-score.mjs';
const require=createRequire(import.meta.url),{schemaForPurpose,systemInstructions}=require('../server/assistant.cjs');
const variant=process.argv.find(x=>x.startsWith('--model='))?.slice(8)||'small';

if(!configurations[variant])throw Error('Choose --model=small, compact or large.');
const config=configurations[variant],directory='release/model-comparison';await mkdir(directory,{recursive:true});
const catalogData=JSON.parse(await readFile('public/songs/free-catalog.json','utf8')),freeCatalog=catalogData.songs,catalog=freeCatalog.map(song=>song.title),bible=JSON.parse(await readFile('public/bibles/engwebp.json','utf8'));
const cases=[
 {id:'song-motion',purpose:'song',prompt:'Find Amazing Grace with lyrics and chords and a blue moving waves background.',types:['song'],song:'Amazing Grace'},
 {id:'scripture-picture',purpose:'scripture',prompt:'Create exact Scripture slides for John 3:16–18. I will add my own picture background.',types:['scripture'],reference:/john\s*3\s*:\s*16\s*[-–]\s*18/i},
 {id:'countdown-word',purpose:'animation',prompt:'Create a two-minute countdown followed by one welcome slide.',types:['countdown','slide'],seconds:120},
 {id:'countdown-number-motion',purpose:'animation',prompt:'Create a 5 minute countdown then a welcome slide with a purple moving waves background.',types:['countdown','slide'],seconds:300},
 {id:'full-service',purpose:'service',prompt:'A 2 minute countdown, Amazing Grace, John 3:16–18, then a welcome slide.',types:['countdown','song','scripture','slide'],song:'Amazing Grace',seconds:120},
];
const evidence={date:new Date().toISOString(),variant,model:config.name,modelBytes:(await stat(config.file)).size,modelSha256:config.sha256,systemMemoryBytes:totalmem(),settings:{runtime:'bundled llama.cpp b12909',threads:2,gpuLayers:0,context:4096,batch:128,ubatch:64,temperature:0.1,maxTokens:1600,requestLimitMs:180000,processRssLimitBytes:4.5*1024**3},results:[],limits:['Disposable local inference, no user library or cloud requests.','Different model sizes AND quantizations; does not isolate model-generation quality.','27B uses the smallest published Unsloth quantization to test the requested low-memory use case.','An RSS limit protects the 8 GB host; a stopped attempt does not prove failure on stronger hardware.']};
const sha=createHash('sha256');for await(const bytes of createReadStream(config.file))sha.update(bytes);if(sha.digest('hex')!==config.sha256)throw Error('Downloaded model checksum mismatch.');
const promptFile=process.argv.find(value=>value.startsWith('--prompts='))?.slice(10);
const frozenCases=promptFile?JSON.parse(await readFile(promptFile,'utf8')):variant!=='small'?JSON.parse(await readFile(directory+'/small-prompts.json','utf8')):cases.map(c=>({...c,system:systemInstructions(c.purpose),schema:schemaForPurpose(c.purpose)}));
await writeFile(directory+'/'+variant+'-prompts.json',JSON.stringify(frozenCases,null,2));
let child,peakRssBytes=0,guard='',exited=false;const key=randomBytes(24).toString('hex');const port=await new Promise((res,rej)=>{const s=net.createServer();s.on('error',rej);s.listen(0,'127.0.0.1',()=>{const p=s.address().port;s.close(()=>res(p));});});
const base='http://127.0.0.1:'+port,log=createWriteStream(directory+'/'+variant+'-runtime.log');let sampler;const start=performance.now();
async function save(){evidence.peakRssBytes=peakRssBytes;await writeFile('evidence/model-comparison-'+variant+'.json',JSON.stringify(evidence,null,2)+'\n');}
try{
 child=spawn('/usr/bin/nice',['-n','10',resolve('release/local-assistant/runtime/llama-server'),'-m',resolve(config.file),'--host','127.0.0.1','--port',String(port),'--api-key',key,'--no-webui','-c','4096','-np','1','-t','2','-tb','2','-b','128','-ub','64','--n-gpu-layers','0','--no-warmup'],{cwd:resolve('release/local-assistant/runtime'),stdio:['ignore','ignore','pipe']});child.stderr.pipe(log);child.on('exit',(code,signal)=>{exited=true;evidence.exit={code,signal};});child.on('error',error=>{guard=error.message;exited=true;});
 sampler=setInterval(()=>{try{const rss=Number(execFileSync('/bin/ps',['-o','rss=','-p',String(child.pid)],{encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim())*1024;peakRssBytes=Math.max(peakRssBytes,rss);if(rss>evidence.settings.processRssLimitBytes){guard='Stopped at the 4.5 GiB process RSS budget to protect this 8 GB host.';child.kill('SIGTERM');}}catch{}},500);
 const deadline=Date.now()+90000;let ready=false;while(Date.now()<deadline&&!exited&&!guard){try{ready=(await fetch(base+'/health',{headers:{Authorization:'Bearer '+key},signal:AbortSignal.timeout(1500)})).ok;if(ready)break;}catch{}await pause(200);}
 evidence.startupMs=Math.round(performance.now()-start);if(!ready)throw Error(guard||(exited?'Local runtime exited before becoming ready; see the retained runtime log.':'Local model did not become ready within 90 seconds.'));console.log('READY',config.name,evidence.startupMs+'ms');
 for(const [taskIndex,task] of cases.entries()){if(exited||guard)break;const began=performance.now(),result={id:task.id,purpose:task.purpose,prompt:task.prompt};try{const reply=await fetch(base+'/v1/chat/completions',{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({messages:[{role:'system',content:frozenCases[taskIndex].system},{role:'user',content:JSON.stringify({request:task.prompt,availableSongTitles:catalog})}],temperature:0.1,max_tokens:1600,response_format:{type:'json_schema',schema:frozenCases[taskIndex].schema||schemaForPurpose(task.purpose)},chat_template_kwargs:{enable_thinking:false}}),signal:AbortSignal.timeout(180000)});if(!reply.ok)throw Error('HTTP '+reply.status+' '+await reply.text());const body=await reply.json();result.usage=body.usage;result.finishReason=body.choices?.[0]?.finish_reason;result.raw=body.choices?.[0]?.message?.content;const plan=JSON.parse(result.raw);if(result.finishReason==='length')throw Error('Generation exceeded its token budget.');scoreAssistantCase(task,plan,bible,freeCatalog);result.passed=true;}catch(error){result.passed=false;result.error=guard||error.message;}result.elapsedMs=Math.round(performance.now()-began);result.peakRssBytes=peakRssBytes;evidence.results.push(result);console.log(result.passed?'PASS':'FAIL',task.id,result.elapsedMs+'ms',result.error||'');await save();if(!result.passed&&/abort|timeout|budget|fetch failed/i.test(result.error))break;}
 evidence.status=guard?'resource-limited':evidence.results.length===cases.length&&evidence.results.every(x=>x.passed)?'passed':'failed';if(guard)evidence.error=guard;
}catch(error){evidence.status=guard?'resource-limited':'failed';evidence.error=guard||error.message;console.log('STOP',evidence.error);}finally{clearInterval(sampler);if(child&&!exited){child.kill('SIGTERM');await Promise.race([new Promise(r=>child.once('exit',r)),pause(3000)]);if(!exited)child.kill('SIGKILL');}log.end();evidence.totalMs=Math.round(performance.now()-start);await save();}
console.log('EVIDENCE','evidence/model-comparison-'+variant+'.json');
