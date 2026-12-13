const {spawn}=require('node:child_process');const {randomBytes}=require('node:crypto');const {mkdtemp,mkdir,writeFile,rm,stat}=require('node:fs/promises');const {createReadStream,existsSync}=require('node:fs');const path=require('node:path');const os=require('node:os');
const {startLocalServer}=require('./server.cjs');const {privateIP}=require('./secure-phone.cjs');
const FRAME_BYTES=1280*720*4;
function streamHandler(streams){return async(req,res,url)=>{const match=/^\/cast\/([a-f0-9]{64})\/(live\.m3u8|init\.mp4|segment-\d{1,12}\.m4s)$/.exec(url.pathname),stream=match&&streams.get(match[1]);if(!['GET','HEAD'].includes(req.method)||!stream||url.search){res.writeHead(404).end();return true;}const file=path.join(stream.directory,match[2]);try{const info=await stat(file);if(!info.isFile()||info.size<1||info.size>8*1024*1024)throw Error('invalid');let start=0,end=info.size-1,status=200;const range=req.headers.range;if(range){const requested=/^bytes=(\d+)-(\d*)$/.exec(range);if(!requested){res.writeHead(416).end();return true;}start=Number(requested[1]);end=requested[2]?Number(requested[2]):end;if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||end<start||end>=info.size){res.writeHead(416,{'Content-Range':'bytes */'+info.size}).end();return true;}status=206;res.setHeader('Content-Range',`bytes ${start}-${end}/${info.size}`);}res.writeHead(status,{'Content-Type':match[2].endsWith('.m3u8')?'application/vnd.apple.mpegurl':'video/mp4','Cache-Control':'no-store','Accept-Ranges':'bytes','Content-Length':end-start+1});if(req.method==='HEAD')res.end();else{const fileStream=createReadStream(file,{start,end});fileStream.on('error',()=>res.destroy());res.on('close',()=>fileStream.destroy());fileStream.pipe(res);}}catch{res.writeHead(404).end();}return true;};}
// Each display owns one native process and AVPlayer. The shared lyric encoder is
// still reused, but choosing/restarting one route cannot replace another player.
function createNativeAirPlay({helper,root,createRenderer,createCredentials,revokeCredentials,networks,onDiagnostic=null,onFocusOperator=null,port=47834,platform=process.platform,spawnChild=spawn,now=()=>performance.now()}){
 let state='idle',error='',outputs=[],directory,server,heartbeat,credentials,stopping,starting,session=0;
 const streams=new Map(),resources=[],workers=[];
 const status=()=>({supported:platform==='darwin'&&existsSync(helper),state,error,outputs:outputs.map((role,index)=>{
  const worker=workers[index];return {display:index+1,role,active:worker?.active===true,playbackReady:worker?.playbackReady===true,videoReady:worker?.videoReady===true,playbackSeconds:worker?.time||0,state:worker?.state||'preparing',error:worker?.error||'',processId:worker?.child?.pid||null,statusAgeMs:Number.isFinite(worker?.lastSeen)?Math.max(0,now()-worker.lastSeen):null,progressAgeMs:Number.isFinite(worker?.lastAdvance)?Math.max(0,now()-worker.lastAdvance):null};
 })});
 async function closeChild(child){
  if(!child||child.exitCode!==null||child.signalCode)return;
  await new Promise(resolve=>{let force;const finish=()=>{clearTimeout(timer);clearTimeout(force);resolve();};const timer=setTimeout(()=>{child.kill('SIGTERM');force=setTimeout(()=>{child.kill('SIGKILL');resolve();},1000);},2000);child.once('exit',finish);try{child.stdin.end();}catch{child.kill('SIGTERM');}});
 }
 async function stop(){if(stopping)return stopping;stopping=(async()=>{
  ++session;state='stopping';clearInterval(heartbeat);heartbeat=null;
  const retired=workers.splice(0),children=retired.map(worker=>{worker.generation++;return worker.child;});
  for(const resource of resources.splice(0)){clearInterval(resource.timer);clearInterval(resource.healthTimer);resource.renderer?.close();children.push(resource.encoder);}
  streams.clear();if(server){server.closeAllConnections?.();await new Promise(resolve=>server.close(resolve));server=null;}
  if(credentials){try{revokeCredentials(credentials);}catch{}credentials=null;}
  await Promise.all([...children.map(closeChild),...retired.map(worker=>worker.closing)]);
  if(directory){await rm(directory,{recursive:true,force:true});directory=null;}outputs=[];state='idle';
 })().finally(()=>{stopping=null;});return stopping;}
 const fail=message=>{error=message;void stop().catch(()=>{state='idle';});};
 function monitor(child,onLine,isCurrent,onFailure=fail){let buffer='';child.stdout.on('data',chunk=>{
  if(!isCurrent())return;buffer+=chunk.toString();if(buffer.length>65536){onFailure('The native display helper returned an invalid response.');return;}
  let line;while((line=buffer.indexOf('\n'))>=0){const raw=buffer.slice(0,line);buffer=buffer.slice(line+1);try{onLine(JSON.parse(raw));}catch{onFailure('The native display helper returned an invalid response.');return;}}
 });child.on('error',()=>{if(isCurrent())onFailure('The native display helper could not start. Reinstall Lucent.');});}
 function requireDisplay(display){if(!Number.isInteger(display)||display<1||display>outputs.length)throw Error('Choose a configured AirPlay display.');return workers[display-1];}
 function markFailed(worker,message){worker.state='failed';worker.error=message;worker.active=false;worker.playbackReady=false;worker.videoReady=false;worker.generation++;const child=worker.child;worker.child=null;worker.closing=Promise.all([closeChild(child),worker.closing]);}
 function updateWorker(worker,message){
  if(message.protocol!==2||message.display!==worker.display||message.pid!==worker.child?.pid)throw Error('Invalid route identity.');
  if(message.type==='route-ready'){worker.state='choosing';worker.lastSeen=now();return;}
  if(message.type==='select'){const display=message.nextDisplay;requireDisplay(display);void select(display).catch(()=>{});return;}
  if(message.type==='operator'){onFocusOperator?.();return;}
  if(message.type==='error'){markFailed(worker,'This AirPlay player could not start. Retry this display.');return;}
  if(message.type!=='route-status'||!['active','ready','videoReady','waiting','failed'].every(key=>typeof message[key]==='boolean')||!Number.isFinite(message.time)||message.time<0)throw Error('Invalid route status.');
  const stamp=now(),wasActive=worker.active,advanced=message.time>worker.time+0.05;
  worker.lastSeen=stamp;worker.active=message.active;worker.playbackReady=message.ready;worker.videoReady=message.videoReady;worker.time=message.time;
  if(message.failed){markFailed(worker,'The video player failed. Retry this display; other displays remain connected.');return;}
  if(message.active&&!wasActive){worker.lastAdvance=stamp;worker.hasAdvanced=false;}
  if(message.active&&wasActive&&advanced){worker.lastAdvance=stamp;worker.hasAdvanced=true;}
  if(message.active){worker.hadRoute=true;worker.state=stamp-worker.lastAdvance>8000?'stalled':message.ready&&worker.hasAdvanced&&!message.waiting?'playing':'waiting';worker.error=worker.state==='stalled'?'Video stopped advancing. Retry this display.':'';}
  else{worker.state=worker.hadRoute?'disconnected':'choosing';worker.error=worker.hadRoute?'AirPlay disconnected. Choose the receiver again.':'';}
 }
 async function launchWorker(worker,show,current){
  try{
  const old=worker.child;worker.child=null;const generation=++worker.generation;
  worker.state='preparing';worker.error='';worker.active=false;worker.playbackReady=false;worker.videoReady=false;worker.time=0;worker.hasAdvanced=false;worker.hadRoute=false;worker.lastAdvance=now();worker.lastSeen=now();
  worker.closing=Promise.all([closeChild(old),worker.closing]);await worker.closing;
  const isCurrent=()=>session===current&&worker.generation===generation&&workers[worker.display-1]===worker;
  const check=()=>{if(!isCurrent())throw Error('AirPlay display preparation cancelled.');};check();
  await writeFile(worker.config,JSON.stringify({display:worker.display,count:outputs.length,show,outputs:[{url:worker.url}]}),{mode:0o600});check();
  const child=spawnChild(helper,['routes',worker.config],{stdio:['pipe','pipe','ignore'],env:{PATH:'/usr/bin:/bin',HOME:os.homedir()}});worker.child=child;
  const failure=message=>{if(isCurrent())markFailed(worker,message);};
  child.stdin.on('error',()=>failure('AirPlay player closed. Retry this display.'));
  child.on('exit',()=>failure('AirPlay player closed. Retry this display; other displays remain connected.'));
  monitor(child,message=>updateWorker(worker,message),isCurrent,failure);
  const deadline=Date.now()+12000;while(worker.state==='preparing'){check();if(Date.now()>deadline){failure('AirPlay player did not respond. Retry this display.');break;}await new Promise(resolve=>setTimeout(resolve,50));}
  if(worker.state==='failed')throw Error(worker.error);check();
  }catch(reason){if(session===current&&workers[worker.display-1]===worker&&worker.state!=='failed')markFailed(worker,'This AirPlay player could not be prepared. Retry this display.');throw reason;}
 }
 async function reconnect(display){const worker=requireDisplay(display);if(state!=='ready')throw Error('Prepare AirPlay outputs first.');if(worker.restarting)throw Error('This AirPlay display is still preparing.');worker.restarting=true;
  try{for(const other of workers)if(other!==worker&&other.child&&!other.child.stdin.destroyed)other.child.stdin.write('hide\n');await launchWorker(worker,true,session);return status();}finally{worker.restarting=false;}
 }
 async function select(display){const worker=requireDisplay(display);if(state!=='ready')throw Error('AirPlay outputs are still preparing.');if(worker.state==='failed'||!worker.child)return reconnect(display);if(worker.restarting)throw Error('This AirPlay display is still preparing.');for(const other of workers)if(other!==worker&&other.child&&!other.child.stdin.destroyed)other.child.stdin.write('hide\n');worker.child.stdin.write('focus\n');return status();}
 async function prepare({count,credential,network}={}){
  if(!status().supported)throw Error('Native AirPlay is available in the macOS build. Other receivers require a separately supported connection.');if(![1,2,3].includes(count))throw Error('Choose one, two or three displays.');
  if(state==='preparing')throw Error('Wireless outputs are still preparing.');if(state==='ready'&&outputs.length===count){await select((workers.find(worker=>!worker.active)||workers[0]).display);return status();}
  await stop();const current=++session,check=()=>{if(current!==session)throw Error('Wireless preparation cancelled.');};state='preparing';error='';
  try{
   const available=networks().filter(value=>privateIP(new URL(value.url).hostname)),address=available.find(value=>new URL(value.url).hostname===network)||available[0];if(!address)throw Error('Connect the Mac to a private Wi-Fi or Ethernet network first.');
   const host=new URL(address.url).hostname;credentials=createCredentials(credential);directory=await mkdtemp(path.join(os.tmpdir(),'lucent-airplay-'));check();outputs=count===3?['audience','audience','aux']:Array(count).fill('audience');
   const urls={};for(const role of [...new Set(outputs)]){
    const streamDirectory=path.join(directory,role);await mkdir(streamDirectory,{mode:0o700});check();const capability=randomBytes(32).toString('hex');streams.set(capability,{directory:streamDirectory,role});urls[role]='http://'+host+':'+port+'/cast/'+capability+'/live.m3u8';
    const encoder=spawnChild(helper,['encode',streamDirectory],{stdio:['pipe','pipe','ignore'],env:{PATH:'/usr/bin:/bin',HOME:os.homedir()}}),resource={encoder,renderer:null,timer:null};resources.push(resource);let latest=Buffer.alloc(FRAME_BYTES),blocked=false;const began=performance.now();
    encoder.stdin.on('error',()=>{if(current===session)fail('The video encoder disconnected. Reopen wireless outputs.');});encoder.stdin.on('drain',()=>{blocked=false;});encoder.on('exit',()=>{if(current===session)fail('The video encoder stopped. Reopen wireless outputs.');});monitor(encoder,message=>{if(current!==session)return;if(message.type==='error')fail(message.message||'The video encoder failed.');},()=>current===session);
    const renderer=await createRenderer(role,credentials[role],image=>{if(image.length===FRAME_BYTES)latest=image;},()=>{if(current===session)fail('A wireless renderer stopped. Reopen wireless outputs.');});if(current!==session){renderer.close();throw Error('Wireless preparation cancelled.');}resource.renderer=renderer;
    let healthBusy=false;resource.healthTimer=setInterval(async()=>{if(healthBusy||current!==session||!renderer.probe)return;healthBusy=true;try{if(!await renderer.probe())throw Error('unresponsive');}catch{if(current===session)fail('A wireless video renderer is unresponsive. Outputs stopped; reopen wireless outputs.');}finally{healthBusy=false;}},1000);
    resource.timer=setInterval(()=>{if(blocked||current!==session)return;const header=Buffer.alloc(8);header.writeBigUInt64BE(BigInt(Math.floor(performance.now()-began)));blocked=!encoder.stdin.write(Buffer.concat([header,latest]));},100);
   }
   server=await startLocalServer(root,port,{host:'0.0.0.0',allowedHosts:['*'],localPeersOnly:true,requestHandler:streamHandler(streams)});check();
   // A random available port is used by isolated tests; production keeps its fixed port.
   if(port===0)for(const role of Object.keys(urls))urls[role]=urls[role].replace(':0/',':'+server.address().port+'/');
   const deadline=Date.now()+12000;for(const role of [...new Set(outputs)]){check();while(!existsSync(path.join(directory,role,'live.m3u8'))){check();if(Date.now()>deadline)throw Error('Video preparation timed out. Stop and retry wireless outputs.');await new Promise(resolve=>setTimeout(resolve,100));}}
   outputs.forEach((role,index)=>workers.push({display:index+1,role,url:urls[role],config:path.join(directory,'display-'+(index+1)+'.json'),generation:0,child:null,state:'preparing',error:'',hadRoute:false,restarting:false}));
   onDiagnostic?.({directory,outputs:outputs.map((role,index)=>({role,url:urls[role],display:index+1}))});
   heartbeat=setInterval(()=>{
    if(current!==session)return;
    try{if(!networks().some(value=>new URL(value.url).hostname===host)){fail('The host network changed. Wireless outputs stopped; choose receivers again on the new network.');return;}
     for(const worker of workers){if(!worker.child||worker.restarting||worker.state==='preparing')continue;if(now()-worker.lastSeen>5000){markFailed(worker,'This AirPlay player stopped responding. Retry this display; other displays remain connected.');continue;}if(worker.active&&now()-worker.lastAdvance>8000){worker.state='stalled';worker.error='Video stopped advancing. Retry this display.';}if(!worker.child.stdin.destroyed)worker.child.stdin.write('ping\n');}
    }catch{fail('The host network could not be verified. Check the connection and reopen wireless outputs.');}
   },1000);
   const launched=await Promise.allSettled(workers.map((worker,index)=>launchWorker(worker,index===0,current)));check();
   if(launched.every(value=>value.status==='rejected'))throw Error('AirPlay players could not start. Stop and retry wireless outputs.');state='ready';return status();
  }catch(reason){await stop();error=reason.message;throw reason;}
 }
 function start(args){if(starting)return Promise.reject(Error('Wireless outputs are still preparing.'));starting=prepare(args).finally(()=>{starting=null;});return starting;}
 return {status,start,stop,select,reconnect};
}
module.exports={createNativeAirPlay,streamHandler,FRAME_BYTES};
