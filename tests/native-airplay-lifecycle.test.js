import test from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {PassThrough,Writable} from 'node:stream';
import {createRequire} from 'node:module';
import {mkdtemp,writeFile,rm,access} from 'node:fs/promises';
import {readFileSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const {createNativeAirPlay}=createRequire(import.meta.url)('../desktop/native-airplay.cjs');
const waitFor=async check=>{const end=Date.now()+3000;while(!check()){assert.ok(Date.now()<end,'Timed out waiting for synthetic lifecycle event');await new Promise(resolve=>setTimeout(resolve,5));}};
async function fixture({failedDisplays=[]}={}){
 const directory=await mkdtemp(join(tmpdir(),'lucent-airplay-lifecycle-')),helper=join(directory,'synthetic-helper');await writeFile(helper,'synthetic');
 const children=[],renderers=[],revoked=[];let pid=20000,clock=1000,focused=0,diagnostic;
 class Child extends EventEmitter{
  constructor(args){super();this.args=args;this.pid=++pid;this.exitCode=null;this.signalCode=null;this.stdout=new PassThrough();this.stderr=new PassThrough();this.commands=[];
   if(args[0]==='routes')this.config=JSON.parse(readFileSync(args[1]));
   this.stdin=new Writable({write:(chunk,_encoding,done)=>{if(this.config)this.commands.push(String(chunk));done();}});
   this.stdin.on('finish',()=>{if(!this.holdExit)this.exit();});
   if(args[0]==='encode')writeFileSync(join(args[1],'live.m3u8'),'#EXTM3U\n');
   else setTimeout(()=>this.message({type:failedDisplays.includes(this.config.display)?'error':'route-ready'}),0);
  }
  message(fields){this.stdout.write(JSON.stringify({protocol:2,display:this.config.display,pid:this.pid,...fields})+'\n');}
  status(fields={}){this.message({type:'route-status',active:true,ready:true,videoReady:true,time:10,waiting:false,failed:false,...fields});}
  exit(code=0){if(this.exitCode!==null)return;this.exitCode=code;this.emit('exit',code);}
  kill(signal='SIGTERM'){this.signalCode=signal;this.exit(1);return true;}
 }
 const manager=createNativeAirPlay({helper,root:directory,port:0,platform:'darwin',now:()=>clock,networks:()=>[{url:'http://127.0.0.1:47834'}],
  createCredentials:()=>({audience:'synthetic-lyrics',aux:'synthetic-chords'}),revokeCredentials:value=>revoked.push(value),onFocusOperator:()=>focused++,onDiagnostic:value=>{diagnostic=value;},
  createRenderer:async(role,key)=>{const renderer={role,key,closed:false,close(){this.closed=true;},probe:async()=>true};renderers.push(renderer);return renderer;},
  spawnChild:(_helper,args)=>{const child=new Child(args);children.push(child);return child;}
 });
 return {manager,children,renderers,revoked,get diagnostic(){return diagnostic;},get focused(){return focused;},advance:ms=>{clock+=ms;},routes:()=>children.filter(child=>child.config).sort((a,b)=>a.config.display-b.config.display||a.pid-b.pid),cleanup:async()=>{await manager.stop();await rm(directory,{recursive:true,force:true});}};
}
test('each AirPlay display owns its routing process and encoder while matching lyrics share one renderer',async()=>{
 const f=await fixture();try{const state=await f.manager.start({count:3,credential:'synthetic'}),routes=f.routes();assert.equal(state.state,'ready');assert.equal(routes.length,3);assert.equal(new Set(state.outputs.map(value=>value.processId)).size,3);assert.deepEqual(routes.map(child=>child.config.display),[1,2,3]);assert.ok(routes.every(child=>child.config.outputs.length===1));assert.deepEqual(routes.map(child=>child.config.show),[true,false,false]);assert.notEqual(routes[0].config.outputs[0].url,routes[1].config.outputs[0].url);assert.equal(f.children.filter(child=>child.args[0]==='encode').length,3);assert.notEqual(routes[1].config.outputs[0].url,routes[2].config.outputs[0].url);assert.deepEqual(f.renderers.map(value=>value.role),['audience','aux']);assert.ok(!JSON.stringify(state).includes('synthetic-lyrics'));
  routes[0].message({type:'select',nextDisplay:2});await waitFor(()=>routes[1].commands.includes('focus\n'));assert.equal(routes[0].commands.includes('focus\n'),false);routes[1].message({type:'operator'});assert.equal(f.focused,1);
  const feed=f.diagnostic.outputs[0].url;assert.equal((await fetch(feed)).status,200);await f.manager.stop();await assert.rejects(fetch(feed));assert.equal(f.revoked.length,1);assert.ok(f.renderers.every(value=>value.closed));assert.ok(f.children.every(child=>child.exitCode!==null));await assert.rejects(access(f.diagnostic.directory));
 }finally{await f.cleanup();}
});
test('one AirPlay player crash, retry and late callbacks cannot replace or stop the other route',async()=>{
 const f=await fixture();try{await f.manager.start({count:2});const [left,right]=f.routes();for(const child of[left,right]){child.status({time:1});child.status({time:2});}assert.ok(f.manager.status().outputs.every(output=>output.state==='playing'));
  right.exit(1);assert.equal(f.manager.status().outputs[1].state,'failed');assert.equal(f.manager.status().outputs[0].state,'playing');assert.equal(left.exitCode,null);const before=left.pid;
  await f.manager.reconnect(2);const replacement=f.routes().at(-1);assert.equal(f.manager.status().outputs[0].processId,before);assert.notEqual(replacement.pid,right.pid);assert.equal(f.revoked.length,0);assert.equal(f.renderers.length,1);assert.equal(left.exitCode,null);
  right.message({type:'route-status',active:false});assert.equal(f.manager.status().outputs[1].processId,replacement.pid);assert.equal(f.manager.status().outputs[1].state,'choosing');await f.manager.select(1);assert.ok(left.commands.includes('focus\n'));assert.equal(replacement.config.outputs[0].url,right.config.outputs[0].url);assert.notEqual(replacement.config.outputs[0].url,left.config.outputs[0].url);
 }finally{await f.cleanup();}
});
test('selected but stalled video and a lost AirPlay route never report a healthy sending display',async()=>{
 const f=await fixture();try{await f.manager.start({count:2});const[left,right]=f.routes();left.status({time:1});assert.equal(f.manager.status().outputs[0].state,'waiting');left.status({time:2});right.status({time:1});right.status({time:2});assert.ok(f.manager.status().outputs.every(output=>output.state==='playing'));
  f.advance(9000);left.status({time:2});right.status({time:3});assert.equal(f.manager.status().outputs[0].state,'stalled');assert.equal(f.manager.status().outputs[1].state,'playing');assert.match(f.manager.status().outputs[0].error,/stopped advancing/);
  left.status({active:false,time:2});assert.equal(f.manager.status().outputs[0].state,'disconnected');assert.match(f.manager.status().outputs[0].error,/disconnected/);assert.equal(right.exitCode,null);assert.equal(f.manager.status().state,'ready');assert.equal(f.revoked.length,0);
 }finally{await f.cleanup();}
});
test('a wrong route identity or malformed helper response fails only its own display',async()=>{
 const f=await fixture();try{await f.manager.start({count:3});const[left,right,chords]=f.routes();left.status({time:1});left.status({time:2});right.message({type:'route-status',pid:left.pid});assert.equal(f.manager.status().outputs[1].state,'failed');assert.equal(left.exitCode,null);chords.stdout.write('not-json\n');assert.equal(f.manager.status().outputs[2].state,'failed');assert.equal(f.manager.status().outputs[0].state,'playing');for(const display of[0,4,1.5,'2',null]){await assert.rejects(f.manager.select(display),/configured/);await assert.rejects(f.manager.reconnect(display),/configured/);}assert.equal(f.revoked.length,0);
 }finally{await f.cleanup();}
});
test('disconnect during a pending AirPlay retry cannot resurrect a worker or keep its feed alive',async()=>{
 const f=await fixture();try{await f.manager.start({count:2});const[left,right]=f.routes();right.holdExit=true;const retry=f.manager.reconnect(2);const rejected=assert.rejects(retry,/cancelled/);await waitFor(()=>right.stdin.writableEnded);const stopped=f.manager.stop();right.exit();await stopped;await rejected;assert.equal(f.routes().length,2);assert.equal(left.exitCode,0);assert.equal(f.manager.status().state,'idle');assert.equal(f.revoked.length,1);assert.deepEqual(f.manager.status().outputs,[]);
 }finally{await f.cleanup();}
});

test('an unresponsive AirPlay worker is stopped alone and other receivers keep their current player',async()=>{
 const f=await fixture();try{await f.manager.start({count:2});const[left,right]=f.routes();left.status({time:1});left.status({time:2});right.status({time:1});right.status({time:2});f.advance(6001);right.status({time:3});await waitFor(()=>f.manager.status().outputs[0].state==='failed');assert.match(f.manager.status().outputs[0].error,/stopped responding/);assert.equal(right.exitCode,null);assert.equal(f.manager.status().outputs[1].state,'playing');assert.equal(f.revoked.length,0);
 }finally{await f.cleanup();}
});
test('a partial player startup is visible and recoverable; no available players fails closed',async()=>{
 const partial=await fixture({failedDisplays:[2]});try{const status=await partial.manager.start({count:2});assert.equal(status.state,'ready');assert.equal(status.outputs[1].state,'failed');assert.match(status.outputs[1].error,/could not start/);assert.equal(partial.routes()[0].exitCode,null);}finally{await partial.cleanup();}
 const failed=await fixture({failedDisplays:[1,2]});try{await assert.rejects(failed.manager.start({count:2}),/could not start/);assert.equal(failed.manager.status().state,'idle');assert.equal(failed.revoked.length,1);assert.ok(failed.children.every(child=>child.exitCode!==null));}finally{await failed.cleanup();}
});

test('a display delay is validated, reported, saved through its callback and restored at start',async()=>{
 const f=await fixture();try{
  assert.throws(()=>f.manager.setDelay(4,100),/configured AirPlay display/);for(const value of [-100,50,4100,'300',1.5])assert.throws(()=>f.manager.setDelay(1,value),/between 0 and 4 seconds/);
  assert.equal(f.manager.setDelay(2,1300).outputs.length,0);const state=await f.manager.start({count:2,credential:'synthetic'});assert.deepEqual(state.outputs.map(value=>value.delayMs),[0,1300]);
  assert.deepEqual(f.manager.setDelay(1,400).outputs.map(value=>value.delayMs),[400,1300]);await f.manager.stop();assert.deepEqual((await f.manager.start({count:2,credential:'synthetic'})).outputs.map(value=>value.delayMs),[400,1300]);
 }finally{await f.cleanup();}
});
test('a delayed display receives the same frames later while the other display stays live',async()=>{
 const directory=await mkdtemp(join(tmpdir(),'lucent-airplay-delay-')),helper=join(directory,'synthetic-helper');await writeFile(helper,'synthetic');
 const {FRAME_BYTES}=createRequire(import.meta.url)('../desktop/native-airplay.cjs'),seen=[[],[]],saved=[];let paint,encoders=0,pid=30000;
 class Child extends EventEmitter{
  constructor(args){super();this.pid=++pid;this.exitCode=null;this.signalCode=null;this.stdout=new PassThrough();
   if(args[0]==='encode'){const slot=encoders++;writeFileSync(join(args[1],'live.m3u8'),'#EXTM3U\n');this.stdin=new Writable({write:(chunk,_encoding,done)=>{seen[slot].push([performance.now(),chunk[8]]);done();}});}
   else{const config=JSON.parse(readFileSync(args[1]));this.stdin=new Writable({write:(_chunk,_encoding,done)=>done()});setTimeout(()=>this.stdout.write(JSON.stringify({protocol:2,display:config.display,pid:this.pid,type:'route-ready'})+'\n'),0);}
   this.stdin.on('finish',()=>this.exit());
  }
  exit(code=0){if(this.exitCode!==null)return;this.exitCode=code;this.emit('exit',code);}
  kill(){this.exit(1);return true;}
 }
 const manager=createNativeAirPlay({helper,root:directory,port:0,platform:'darwin',networks:()=>[{url:'http://127.0.0.1:47834'}],initialDelays:[0,600,0],onDelayChange:value=>saved.push(value),createCredentials:()=>({audience:'a',aux:'b'}),revokeCredentials:()=>{},
  createRenderer:async(_role,_key,onPaint)=>{paint=onPaint;return {close(){},probe:async()=>true};},spawnChild:(_helper,args)=>new Child(args)});
 try{
  await manager.start({count:2,credential:'synthetic'});await new Promise(resolve=>setTimeout(resolve,350));paint(Buffer.alloc(FRAME_BYTES,7));
  const first=slot=>seen[slot].find(entry=>entry[1]===7)?.[0];await waitFor(()=>first(0)&&first(1));
  assert.ok(first(1)-first(0)>=400&&first(1)-first(0)<=900,'display 2 should show the frame about 0.6 s after display 1');
  manager.setDelay(2,0);assert.deepEqual(saved,[[0,0,0]]);paint(Buffer.alloc(FRAME_BYTES,9));const second=slot=>seen[slot].find(entry=>entry[1]===9)?.[0];await waitFor(()=>second(0)&&second(1));
  assert.ok(Math.abs(second(1)-second(0))<=250,'with no delay both displays receive a new frame together');
 }finally{await manager.stop();await rm(directory,{recursive:true,force:true});}
});
