import test from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {PassThrough,Writable} from 'node:stream';
import {createRequire} from 'node:module';
import {mkdtemp,writeFile,rm,readFile,mkdir,symlink,stat} from 'node:fs/promises';
import {readFileSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const require=createRequire(import.meta.url);
const {createNativeAirPlay,streamHandler,createDiagnosticLog,safeDetail,safeEvidence}=require('../desktop/native-airplay.cjs');
const {readNativeDisplayStatus}=require('../server/native-display-status.cjs');
const waitFor=async check=>{const end=Date.now()+3000;while(!check()){assert.ok(Date.now()<end,'Timed out waiting for synthetic diagnostic event');await new Promise(resolve=>setTimeout(resolve,5));}};
async function fixture(){
 const directory=await mkdtemp(join(tmpdir(),'lucent-airplay-diagnostics-')),helper=join(directory,'synthetic-helper');await writeFile(helper,'synthetic');
 const children=[],events=[];let pid=30000,clock=1000;
 class Child extends EventEmitter{
  constructor(args){super();this.args=args;this.pid=++pid;this.exitCode=null;this.signalCode=null;this.stdout=new PassThrough();
   if(args[0]==='routes')this.config=JSON.parse(readFileSync(args[1]));
   this.stdin=new Writable({write:(_chunk,_encoding,done)=>done()});this.stdin.on('finish',()=>this.exit());
   if(args[0]==='encode')writeFileSync(join(args[1],'live.m3u8'),'#EXTM3U\n');else setTimeout(()=>this.route({type:'route-ready'}),0);
  }
  raw(value){this.stdout.write(JSON.stringify(value)+'\n');}
  route(fields){this.raw({protocol:2,display:this.config.display,pid:this.pid,...fields});}
  exit(code=0){if(this.exitCode!==null)return;this.exitCode=code;this.emit('exit',code);}
  kill(signal='SIGTERM'){this.signalCode=signal;this.exit(1);return true;}
 }
 const manager=createNativeAirPlay({helper,root:directory,port:0,platform:'darwin',now:()=>clock,networks:()=>[{url:'http://127.0.0.1:47834'}],onEvent:event=>events.push(event),
  createCredentials:()=>({audience:'synthetic-lyrics',aux:'synthetic-chords'}),revokeCredentials:()=>{},createRenderer:async()=>({close(){},probe:async()=>true}),
  spawnChild:(_helper,args)=>{const child=new Child(args);children.push(child);return child;}});
 return {manager,children,events,advance:ms=>{clock+=ms;},encoder:()=>children.find(child=>child.args[0]==='encode'),routes:()=>children.filter(child=>child.config).sort((a,b)=>a.config.display-b.config.display),cleanup:async()=>{await manager.stop();await rm(directory,{recursive:true,force:true});}};
}
test('diagnostic sanitizers keep only allow-listed codes and never paths, URLs or free text',()=>{
 assert.deepEqual(safeDetail({stage:'segment',attempt:3,code:640,underlyingCode:28,domain:'NSCocoaErrorDomain',underlyingDomain:'NSPOSIXErrorDomain',folderExists:true,freeBytes:12,sequence:9,path:'/private/secret',message:'http://10.0.0.2/cast/abc',extra:{a:1}}),{stage:'segment',attempt:3,code:640,underlyingCode:28,sequence:9,freeBytes:12,domain:'NSCocoaErrorDomain',underlyingDomain:'NSPOSIXErrorDomain',folderExists:true});
 assert.deepEqual(safeDetail({stage:'/tmp/x',domain:'bad domain/with path',code:'1'}),{});assert.equal(safeDetail('text'),null);
 assert.deepEqual(safeEvidence({rate:1,externalChanges:2,pickerOpened:1,waitingReason:'http://x',likelyToKeepUp:true,receiver:'Living Room TV',url:'http://10.0.0.2',screens:Infinity}),{rate:1,externalChanges:2,pickerOpened:1,likelyToKeepUp:true});
 assert.deepEqual(safeEvidence({behindLive:2.71,catchUps:2,position:'segment-9.m4s'}),{behindLive:2.71,catchUps:2});
});
test('a recovered stream write is recorded without stopping outputs; a final failure names its cause and stops them',async()=>{
 const f=await fixture();try{
  await f.manager.start({count:2,credential:'synthetic'});const encoder=f.encoder();
  encoder.raw({type:'write-retry',stage:'segment',attempt:1,domain:'NSCocoaErrorDomain',code:640,underlyingDomain:'NSPOSIXErrorDomain',underlyingCode:28,folderExists:true,freeBytes:0,sequence:41,path:'/private/never'});
  encoder.raw({type:'write-recovered',stage:'segment',attempt:1});
  await waitFor(()=>f.manager.status().diagnostics.writeRetries===2);
  let state=f.manager.status();assert.equal(state.state,'ready');assert.equal(state.diagnostics.lastWriteIssue.recovered,true);assert.equal(state.outputs.length,2);
  assert.deepEqual(f.events.filter(event=>event.type.startsWith('write-')).map(event=>event.type),['write-retry','write-recovered']);
  encoder.raw({type:'error',message:'The local cast stream could not be written.',detail:{stage:'playlist',attempt:3,domain:'NSCocoaErrorDomain',code:640,underlyingDomain:'NSPOSIXErrorDomain',underlyingCode:28,folderExists:true,freeBytes:0,sequence:42}});
  await waitFor(()=>f.manager.status().state==='idle');state=f.manager.status();
  assert.match(state.error,/^The local cast stream could not be written\. The Mac’s disk is full/);assert.equal(state.outputs.length,0);
  assert.equal(state.diagnostics.lastFailure.detail.underlyingCode,28);assert.equal(state.diagnostics.lastFailure.detail.stage,'playlist');
  const failure=f.events.find(event=>event.type==='failure');assert.equal(failure.routes.length,2);assert.ok(!JSON.stringify(f.events).includes('/private/never'));assert.ok(!/cast\/[a-f0-9]{64}/.test(JSON.stringify(f.events)));
 }finally{await f.cleanup();}
});
test('route evidence is kept for the local operator and logged on transitions, but never reaches the hub count or its criteria',async()=>{
 const f=await fixture();try{
  await f.manager.start({count:2,credential:'synthetic'});const [first]=f.routes();
  const evidence={rate:1,timeControl:2,itemStatus:1,externalChanges:0,pickerOpened:1,pickerClosed:1,screens:1,mediaRequests:30,stalls:0,errorEvents:0,lastErrorCode:0,likelyToKeepUp:true,externalAllowed:true,waitingReason:'none',receiverName:'Sanctuary TV'};
  first.route({type:'route-status',active:false,ready:true,videoReady:true,time:12,waiting:false,failed:false,evidence});
  await waitFor(()=>f.manager.status().outputs[0].evidence);
  const state=f.manager.status();assert.equal(state.outputs[0].state,'choosing');assert.equal(state.outputs[0].evidence.pickerOpened,1);assert.equal(state.outputs[0].evidence.receiverName,undefined);
  // Locally decoded video with an opened picker is evidence, not a connection.
  const hub=readNativeDisplayStatus(()=>({airplay:state}));assert.ok(hub.outputs.every(output=>output.connected===false));assert.ok(!JSON.stringify(hub).includes('evidence')&&!JSON.stringify(hub).includes('pickerOpened'));
  first.route({type:'route-status',active:true,ready:true,videoReady:false,time:13,waiting:false,failed:false,evidence:{...evidence,externalChanges:1}});
  await waitFor(()=>f.events.some(event=>event.type==='route'&&event.active===true));
  const route=f.events.find(event=>event.type==='route'&&event.active===true);assert.equal(route.display,1);assert.equal(route.from,'choosing');assert.equal(route.evidence.externalChanges,1);assert.deepEqual(Object.keys(route.stream).sort(),['remoteAgeMs','remotePeers','remoteSegments','selfAgeMs','selfSegments']);
  // Status reports without evidence (an older helper) remain valid.
  first.route({type:'route-status',active:true,ready:true,videoReady:false,time:14,waiting:false,failed:false});
  await waitFor(()=>f.manager.status().outputs[0].state==='playing');assert.equal(f.manager.status().outputs[0].evidence,null);
 }finally{await f.cleanup();}
});
test('segment fetches are classified as this Mac or another network peer without retaining addresses in summaries',async()=>{
 const directory=await mkdtemp(join(tmpdir(),'lucent-airplay-fetch-'));try{
  await mkdir(join(directory,'audience'));await writeFile(join(directory,'audience','segment-1.m4s'),'video');await writeFile(join(directory,'audience','live.m3u8'),'#EXTM3U\n');
  const capability='a'.repeat(64),stream={directory:join(directory,'audience'),role:'audience'},streams=new Map([[capability,stream]]);let clock=5000;const handler=streamHandler(streams,()=>clock);
  const request=async(remoteAddress,file)=>{const res=new PassThrough();res.writeHead=()=>res;res.setHeader=()=>{};const req={method:'GET',headers:{},socket:{remoteAddress,localAddress:'192.168.1.51'}};await handler(req,res,new URL('http://192.168.1.51/cast/'+capability+'/'+file));res.resume();await new Promise(resolve=>res.on('end',resolve));};
  await request('192.168.1.51','segment-1.m4s');await request('::ffff:127.0.0.1','segment-1.m4s');await request('192.168.1.80','live.m3u8');
  assert.deepEqual([stream.fetch.self.count,stream.fetch.remote.count,stream.fetch.peers.size],[2,0,0]);
  await request('192.168.1.80','segment-1.m4s');await request('::ffff:192.168.1.81','segment-1.m4s');await request('192.168.1.80','segment-1.m4s');
  assert.deepEqual([stream.fetch.self.count,stream.fetch.remote.count,stream.fetch.peers.size],[2,3,2]);
  clock+=20000;await request('192.168.1.81','segment-1.m4s');assert.equal([...stream.fetch.peers.values()].filter(last=>clock-last<10000).length,1);
 }finally{await rm(directory,{recursive:true,force:true});}
});
test('the diagnostic log is bounded, rotates once and drops oversized events',async()=>{
 const directory=await mkdtemp(join(tmpdir(),'lucent-airplay-log-'));try{
  const file=join(directory,'logs','airplay-diagnostics.jsonl'),log=createDiagnosticLog(file,600);
  for(let index=0;index<20;index++)await log({type:'snapshot',index,padding:'x'.repeat(60)});await log({type:'huge',padding:'x'.repeat(5000)});
  const current=await readFile(file,'utf8'),previous=await readFile(file+'.1','utf8');assert.ok(current.length<=600&&previous.length<=600);assert.ok(!current.includes('huge'));
  assert.equal(JSON.parse(current.trim().split('\n').at(-1)).index,19);
 }finally{await rm(directory,{recursive:true,force:true});}
});
test('helper error text is replaced by fixed sentences, so a path in it reaches neither the operator nor the log',async()=>{
 const f=await fixture();try{
  await f.manager.start({count:2,credential:'synthetic'});
  f.encoder().raw({type:'error',message:'Native cast encoding could not start: /private/var/folders/zz/secret/lucent-airplay-x/audience http://192.168.1.5:47834/cast/'+'c'.repeat(64),detail:{stage:'init',domain:'NSCocoaErrorDomain',code:4}});
  await waitFor(()=>f.manager.status().state==='idle');const text=JSON.stringify([f.manager.status(),f.events]);
  assert.match(f.manager.status().error,/^The video encoder failed\. \(NSCocoaErrorDomain 4\)/);assert.ok(!text.includes('/private/var')&&!text.includes('192.168.1.5')&&!text.includes('c'.repeat(64)));
 }finally{await f.cleanup();}
});
test('the diagnostic log is owner-only, refuses symbolic links and limits its event rate; HEAD probes are not fetch evidence',async()=>{
 const directory=await mkdtemp(join(tmpdir(),'lucent-airplay-log-safe-'));try{
  const file=join(directory,'logs','airplay-diagnostics.jsonl'),log=createDiagnosticLog(file);
  for(let index=0;index<60;index++)await log({type:'snapshot',index});
  assert.equal((await readFile(file,'utf8')).trim().split('\n').length,40);assert.equal((await stat(file)).mode&0o777,0o600);assert.equal((await stat(join(directory,'logs'))).mode&0o777,0o700);
  const victim=join(directory,'victim.txt'),linked=join(directory,'linked','airplay-diagnostics.jsonl');await writeFile(victim,'keep');await mkdir(join(directory,'linked'));await symlink(victim,linked);
  await createDiagnosticLog(linked)({type:'snapshot'});assert.equal(await readFile(victim,'utf8'),'keep');
  await mkdir(join(directory,'audience'));await writeFile(join(directory,'audience','segment-1.m4s'),'video');
  const capability='d'.repeat(64),stream={directory:join(directory,'audience'),role:'audience'},handler=streamHandler(new Map([[capability,stream]]));
  const res=new PassThrough();res.writeHead=()=>res;res.setHeader=()=>{};await handler({method:'HEAD',headers:{},socket:{remoteAddress:'192.168.1.80',localAddress:'192.168.1.51'}},res,new URL('http://192.168.1.51/cast/'+capability+'/segment-1.m4s'));
  assert.equal(stream.fetch,undefined);
 }finally{await rm(directory,{recursive:true,force:true});}
});
test('a receiver still buffering its first frame is "waiting", not "stalled"; a route that already played stalls after 8 s',async()=>{
 const f=await fixture();try{
  await f.manager.start({count:2,credential:'synthetic'});const [first]=f.routes();const report=(time,fields={})=>first.route({type:'route-status',active:true,ready:true,videoReady:false,time,waiting:false,failed:false,...fields});
  const state=()=>f.manager.status().outputs[0].state;
  report(5,{waiting:true});await waitFor(()=>state()==='waiting');
  f.advance(12000);report(5,{waiting:true});await new Promise(resolve=>setTimeout(resolve,30));assert.equal(state(),'waiting');assert.equal(f.manager.status().outputs[0].error,'');
  f.advance(1000);report(6);await waitFor(()=>state()==='playing');
  f.advance(9000);report(6);await waitFor(()=>state()==='stalled');
  f.advance(1000);report(7);await waitFor(()=>state()==='playing');
 }finally{await f.cleanup();}
});
test('a receiver that never produces a first frame is still reported as stalled after 30 s',async()=>{
 const f=await fixture();try{
  await f.manager.start({count:2,credential:'synthetic'});const [first]=f.routes();
  first.route({type:'route-status',active:true,ready:true,videoReady:false,time:5,waiting:true,failed:false});await waitFor(()=>f.manager.status().outputs[0].state==='waiting');
  f.advance(31000);first.route({type:'route-status',active:true,ready:true,videoReady:false,time:5,waiting:true,failed:false});await waitFor(()=>f.manager.status().outputs[0].state==='stalled');
 }finally{await f.cleanup();}
});
test('the playlist lists upcoming segments, a request for one waits until it is written, and anything further is refused at once',async()=>{
 const {aheadPlaylist}=require('../desktop/native-airplay.cjs');
 const base='#EXTM3U\n#EXT-X-TARGETDURATION:1\n#EXTINF:0.500000,\nsegment-7.m4s\n#EXTINF:0.500000,\nsegment-8.m4s\n';
 assert.equal(aheadPlaylist(base,2),base+'#EXTINF:0.500000,\nsegment-9.m4s\n#EXTINF:0.500000,\nsegment-10.m4s\n');assert.equal(aheadPlaylist('#EXTM3U\n',3),'#EXTM3U\n');
 const directory=await mkdtemp(join(tmpdir(),'lucent-airplay-ahead-'));try{
  await writeFile(join(directory,'live.m3u8'),base);await writeFile(join(directory,'segment-8.m4s'),'video');
  const capability='b'.repeat(64),streams=new Map([[capability,{directory,role:'audience',ahead:2,segmentSeconds:0.5}]]),handler=streamHandler(streams);
  const request=async file=>{const res=new PassThrough();let status=0,length=0;res.writeHead=code=>{status=code;return res;};res.setHeader=()=>{};const started=performance.now();await handler({method:'GET',headers:{},socket:{remoteAddress:'192.168.1.80',localAddress:'192.168.1.51'}},res,new URL('http://192.168.1.51/cast/'+capability+'/'+file));res.on('data',chunk=>{length+=chunk.length;});if(!res.writableEnded&&status!==200)res.end();await new Promise(resolve=>res.on('end',resolve));return {status,length,ms:performance.now()-started};};
  const listed=await request('live.m3u8');assert.equal(listed.status,200);assert.equal(listed.length,aheadPlaylist(base,2).length);
  setTimeout(()=>writeFileSync(join(directory,'segment-9.m4s'),'later'),300);const upcoming=await request('segment-9.m4s');assert.equal(upcoming.status,200);assert.ok(upcoming.ms>=250&&upcoming.ms<2000);
  const beyond=await request('segment-40.m4s');assert.equal(beyond.status,404);assert.ok(beyond.ms<200);const expired=await request('segment-2.m4s');assert.equal(expired.status,404);assert.ok(expired.ms<200);
 }finally{await rm(directory,{recursive:true,force:true});}
});
test('a playlist that has stopped growing drops the look-ahead for the rest of the session',async()=>{
 const {utimes}=await import('node:fs/promises');const {aheadPlaylist}=require('../desktop/native-airplay.cjs');
 const base='#EXTM3U\n#EXTINF:0.500000,\nsegment-8.m4s\n',directory=await mkdtemp(join(tmpdir(),'lucent-airplay-behind-'));try{
  await writeFile(join(directory,'live.m3u8'),base);const capability='c'.repeat(64),stream={directory,role:'audience',ahead:6,segmentSeconds:0.5},handler=streamHandler(new Map([[capability,stream]]));
  const playlist=async()=>{const res=new PassThrough();let body='';res.writeHead=()=>res;res.setHeader=()=>{};res.on('data',chunk=>{body+=chunk;});await handler({method:'GET',headers:{},socket:{remoteAddress:'192.168.1.80',localAddress:'192.168.1.51'}},res,new URL('http://192.168.1.51/cast/'+capability+'/live.m3u8'));await new Promise(resolve=>res.on('end',resolve));return body;};
  assert.equal(await playlist(),aheadPlaylist(base,6));assert.equal(stream.ahead,6);
  const stale=new Date(Date.now()-5000);await utimes(join(directory,'live.m3u8'),stale,stale);assert.equal(await playlist(),base);assert.equal(stream.ahead,0);
  await writeFile(join(directory,'live.m3u8'),base);assert.equal(await playlist(),base);
 }finally{await rm(directory,{recursive:true,force:true});}
});
