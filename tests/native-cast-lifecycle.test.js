import test from 'node:test';import assert from 'node:assert/strict';import{EventEmitter}from'node:events';import{createRequire}from'node:module';import{mkdtemp,writeFile,rm}from'node:fs/promises';import{tmpdir}from'node:os';import{join}from'node:path';
const {createNativeChromecast}=createRequire(import.meta.url)('../desktop/native-chromecast.cjs');
test('disconnect during a pending reconnect cannot resurrect an orphan receiver channel',async()=>{
 const directory=await mkdtemp(join(tmpdir(),'lucent-cast-race-'));let manager,releaseStop,created=0,holdStop=false;
 try{const helper=join(directory,'synthetic-helper');await writeFile(helper,'synthetic');class Client extends EventEmitter{constructor(){super();this.closed=false;this.mediaSessionId=1;created++;}async open(){return'a'.repeat(64);}async play(){return{playerState:'PLAYING',mediaSessionId:1};}async playback(){return{playerState:'PLAYING',mediaSessionId:1};}async close(){this.closed=true;}async stop(){if(holdStop){holdStop=false;await new Promise(resolve=>{releaseStop=resolve;});}this.closed=true;}}
 manager=createNativeChromecast({helper,root:directory,directory,platform:'win32',port:0,networks:()=>[{url:'http://192.168.10.2:47835'}],createCredentials:()=>({audience:'synthetic'}),revokeCredentials:()=>{},discover:async()=>[{id:'synthetic-receiver-1',label:'Synthetic TV',host:'192.168.10.3',model:'Synthetic',lastSeen:Date.now()}],makeClient:()=>new Client(),createRenderer:async(_role,_key,packet)=>{packet({type:'config',avcC:new Uint8Array([1,66,0,31,255,225,0])});let timestamp=0;const timer=setInterval(()=>{packet({type:'sample',timestamp:timestamp+=500000,key:true,bytes:new Uint8Array([0,0,0,1,5])});},70);return{probe:async()=>true,close:()=>clearInterval(timer)};}});
 await manager.scan();await manager.start({count:1,assignments:['synthetic-receiver-1'],credential:'synthetic'});holdStop=true;const reconnect=manager.reconnect(1);while(!releaseStop)await new Promise(resolve=>setTimeout(resolve,5));await manager.stop();releaseStop();await assert.rejects(reconnect,/cancelled/);assert.equal(created,1);assert.equal(manager.status().state,'idle');assert.deepEqual(manager.status().outputs,[]);
 }finally{releaseStop?.();await manager?.stop();await rm(directory,{recursive:true,force:true});}
});
test('two TVs on Wi-Fi each get their own Cast session even when a Hyper-V address is listed first',async()=>{
 const directory=await mkdtemp(join(tmpdir(),'lucent-cast-two-'));let manager;const played=[];
 try{const helper=join(directory,'synthetic-helper');await writeFile(helper,'synthetic');
  class Client extends EventEmitter{constructor({host}){super();this.host=host;this.closed=false;this.mediaSessionId=1;}async open(){return(this.host.endsWith('.21')?'a':'b').repeat(64);}async play(url){played.push({host:this.host,url});return{playerState:'PLAYING',mediaSessionId:1};}async playback(){return{playerState:'PLAYING',mediaSessionId:1};}async close(){this.closed=true;}async stop(){this.closed=true;}}
  manager=createNativeChromecast({helper,root:directory,directory,platform:'win32',port:0,
   networks:()=>[{name:'vEthernet (Default Switch)',url:'http://172.27.80.1:47835',netmask:'255.255.240.0'},{name:'Wi-Fi',url:'http://192.168.1.40:47835',netmask:'255.255.255.0'}],
   createCredentials:()=>({audience:'synthetic'}),revokeCredentials:()=>{},
   discover:async()=>[{id:'synthetic-receiver-1',label:'Chromecast',host:'192.168.1.21',model:'Chromecast',lastSeen:Date.now()},{id:'synthetic-receiver-2',label:'Chromecast',host:'192.168.1.22',model:'Chromecast',lastSeen:Date.now()}],
   makeClient:options=>new Client(options),
   createRenderer:async(_role,_key,packet)=>{packet({type:'config',avcC:new Uint8Array([1,66,0,31,255,225,0])});let timestamp=0;const timer=setInterval(()=>{packet({type:'sample',timestamp:timestamp+=500000,key:true,bytes:new Uint8Array([0,0,0,1,5])});},70);return{probe:async()=>true,close:()=>clearInterval(timer)};}});
  const found=await manager.scan();assert.deepEqual(found.receivers.map(r=>r.host),['192.168.1.21','192.168.1.22']);
  const status=await manager.start({count:2,assignments:['synthetic-receiver-1','synthetic-receiver-2'],credential:'synthetic',network:'172.27.80.1'});
  assert.equal(status.state,'ready');assert.equal(status.sender,'192.168.1.40');
  assert.deepEqual(played.map(p=>p.host),['192.168.1.21','192.168.1.22']);
  assert.ok(played.every(p=>p.url.startsWith('http://192.168.1.40:')));
  assert.deepEqual(status.outputs.map(o=>[o.display,o.receiver,o.state]),[[1,'synthetic-receiver-1','playing'],[2,'synthetic-receiver-2','playing']]);
 }finally{await manager?.stop();await rm(directory,{recursive:true,force:true});}
});
