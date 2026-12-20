const {spawn}=require('node:child_process');const {randomBytes}=require('node:crypto');const {mkdtemp,mkdir,writeFile,readFile,rm,stat,lstat,open,rename}=require('node:fs/promises');const {createReadStream,existsSync,constants}=require('node:fs');const path=require('node:path');const os=require('node:os');
const {startLocalServer}=require('./server.cjs');const {privateIP}=require('./secure-phone.cjs');
const FRAME_BYTES=1280*720*4;
// A receiver may buffer for well over 8 s before its first frame (measured: 12 s
// on a Roku TV). Only a route that has already played is "stalled" after 8 s.
const stallLimit=worker=>worker.hasAdvanced?8000:30000;
// Diagnostics are allow-listed numbers, booleans and fixed words. Paths, receiver
// names, addresses, capability URLs and library content never enter them.
const DETAIL_STAGES=new Set(['init','segment','playlist','append']),WAITING=new Set(['none','minimizeStalls','evaluatingBuffer','noItem','other']);
function safeDetail(value){
 if(!value||typeof value!=='object')return null;const result={};
 if(DETAIL_STAGES.has(value.stage))result.stage=value.stage;
 for(const key of ['attempt','code','underlyingCode','sequence','freeBytes','writerStatus'])if(Number.isSafeInteger(value[key]))result[key]=value[key];
 for(const key of ['domain','underlyingDomain'])if(typeof value[key]==='string'&&/^[A-Za-z0-9._-]{1,64}$/.test(value[key]))result[key]=value[key];
 if(typeof value.folderExists==='boolean')result.folderExists=value.folderExists;return result;
}
function safeEvidence(value){
 if(!value||typeof value!=='object')return null;const result={};
 for(const key of ['rate','timeControl','itemStatus','externalChanges','pickerOpened','pickerClosed','screens','mediaRequests','stalls','errorEvents','lastErrorCode','catchUps','behindLive'])if(Number.isFinite(value[key])&&Math.abs(value[key])<1e9)result[key]=value[key];
 for(const key of ['likelyToKeepUp','externalAllowed'])if(typeof value[key]==='boolean')result[key]=value[key];
 if(WAITING.has(value.waitingReason))result.waitingReason=value.waitingReason;return result;
}
// Helper text is never shown or logged verbatim: only these fixed sentences.
const ENCODER_MESSAGES=new Set(['The local cast stream could not be written.','The local video encoder stopped.','Native cast encoding could not start.']);
const encoderMessage=value=>ENCODER_MESSAGES.has(value)?value:'The video encoder failed.';
function writeCause(detail){
 if(!detail)return '';
 if(detail.underlyingCode===28||detail.code===640)return ' The Mac’s disk is full; free some space, then reopen wireless outputs.';
 if(detail.folderExists===false)return ' Its temporary folder was removed; reopen wireless outputs.';
 if(detail.underlyingCode===13||detail.code===513)return ' Permission to write the temporary stream was denied.';
 return detail.domain?' ('+detail.domain+' '+(detail.code??'')+(detail.underlyingCode!==undefined?' / '+detail.underlyingCode:'')+') Reopen wireless outputs.':'';
}
// Segment fetches say who is actually pulling video. The Mac's own players and
// system services count as "self"; any other private-network peer is "remote".
function noteFetch(stream,req,file,clock){
 if(req.method!=='GET'||!file.startsWith('segment-'))return;
 const fetch=stream.fetch||(stream.fetch={self:{count:0,last:null},remote:{count:0,last:null},peers:new Map()});
 const clean=value=>String(value||'').replace(/^::ffff:/,''),peer=clean(req.socket?.remoteAddress),own=!peer||peer===clean(req.socket?.localAddress)||peer==='127.0.0.1'||peer==='::1',group=own?fetch.self:fetch.remote;
 group.count++;group.last=clock();
 if(!own){fetch.peers.delete(peer);fetch.peers.set(peer,group.last);while(fetch.peers.size>8)fetch.peers.delete(fetch.peers.keys().next().value);}
}
function fetchSummary(stream,clock){
 const fetch=stream?.fetch,stamp=clock(),age=value=>Number.isFinite(value)?Math.max(0,Math.round(stamp-value)):null;
 return {selfSegments:fetch?.self.count||0,selfAgeMs:age(fetch?.self.last),remoteSegments:fetch?.remote.count||0,remoteAgeMs:age(fetch?.remote.last),remotePeers:fetch?[...fetch.peers.values()].filter(last=>stamp-last<10000).length:0};
}
// A small rotating file outside the library profile, so a venue test leaves
// evidence that can be read afterwards.
function createDiagnosticLog(file,maxBytes=262144){
 let queue=Promise.resolve(),size=null,windowStart=0,windowCount=0;
 // Owner-only, never through a symbolic link, and at most 40 events per 10 s
 // so a misbehaving helper cannot churn the disk.
 const regular=async target=>{const info=await lstat(target).catch(()=>null);if(info&&!info.isFile())throw Error('unsafe log');return info;};
 return event=>{queue=queue.then(async()=>{
  const stamp=Date.now();if(stamp-windowStart>10000){windowStart=stamp;windowCount=0;}if(++windowCount>40)return;
  const line=Buffer.from(JSON.stringify(event)+'\n');if(line.length>4096)return;
  await mkdir(path.dirname(file),{recursive:true,mode:0o700});
  const info=await regular(file);if(size===null)size=info?.size||0;
  if(size+line.length>maxBytes){await regular(file+'.1');await rename(file,file+'.1').catch(()=>{});size=0;}
  const handle=await open(file,constants.O_WRONLY|constants.O_APPEND|constants.O_CREAT|(constants.O_NOFOLLOW||0),0o600);
  try{await handle.write(line);}finally{await handle.close();}size+=line.length;
 }).catch(()=>{});return queue;};
}
const MAX_DELAY_MS=4000,MAX_HELD_FRAMES=45;
// Receivers start three target durations behind the end of the playlist. The
// playlist therefore lists the next few segments before they exist, and a
// request for one waits until the encoder has written it.
function aheadPlaylist(text,ahead,seconds=0.5){const names=text.match(/segment-(\d+)\.m4s/g);if(!names)return text;let last=Number(/\d+/.exec(names[names.length-1])[0]),extra='';for(let index=1;index<=ahead;index++)extra+='#EXTINF:'+seconds.toFixed(6)+',\nsegment-'+(last+index)+'.m4s\n';return text.endsWith('\n')?text+extra:text+'\n'+extra;}
function streamHandler(streams,clock=()=>performance.now()){return async(req,res,url)=>{const match=/^\/cast\/([a-f0-9]{64})\/(live\.m3u8|init\.mp4|segment-\d{1,12}\.m4s)$/.exec(url.pathname),stream=match&&streams.get(match[1]);if(!['GET','HEAD'].includes(req.method)||!stream||url.search){res.writeHead(404).end();return true;}const file=path.join(stream.directory,match[2]);try{if(stream.ahead>0&&match[2]==='live.m3u8'&&Date.now()-(await stat(file)).mtimeMs>Math.max(1500,3000*stream.segmentSeconds)){stream.ahead=0;stream.aheadDropped=true;}
  // A playlist that has not grown for three segments means this computer cannot encode on schedule, so nothing further is promised for this session and the receiver keeps its own buffer.
  if(stream.ahead>0){if(match[2]==='live.m3u8'&&!req.headers.range){const body=Buffer.from(aheadPlaylist(await readFile(file,'utf8'),stream.ahead,stream.segmentSeconds));res.writeHead(200,{'Content-Type':'application/vnd.apple.mpegurl','Cache-Control':'no-store','Content-Length':body.length});res.end(req.method==='HEAD'?undefined:body);return true;}if(match[2].startsWith('segment-')&&!existsSync(file)){const wanted=Number(/\d+/.exec(match[2])[0]),names=(await readFile(path.join(stream.directory,'live.m3u8'),'utf8')).match(/segment-(\d+)\.m4s/g),last=names?Number(/\d+/.exec(names[names.length-1])[0]):-1;if(wanted>last&&wanted<=last+stream.ahead+2){const until=Date.now()+(stream.ahead+4)*stream.segmentSeconds*1000;while(!existsSync(file)&&Date.now()<until&&!res.destroyed)await new Promise(resolve=>setTimeout(resolve,20));}}}const info=await stat(file);if(!info.isFile()||info.size<1||info.size>8*1024*1024)throw Error('invalid');let start=0,end=info.size-1,status=200;const range=req.headers.range;if(range){const requested=/^bytes=(\d+)-(\d*)$/.exec(range);if(!requested){res.writeHead(416).end();return true;}start=Number(requested[1]);end=requested[2]?Number(requested[2]):end;if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||end<start||end>=info.size){res.writeHead(416,{'Content-Range':'bytes */'+info.size}).end();return true;}status=206;res.setHeader('Content-Range',`bytes ${start}-${end}/${info.size}`);}res.writeHead(status,{'Content-Type':match[2].endsWith('.m3u8')?'application/vnd.apple.mpegurl':'video/mp4','Cache-Control':'no-store','Accept-Ranges':'bytes','Content-Length':end-start+1});noteFetch(stream,req,match[2],clock);if(req.method==='HEAD')res.end();else{const fileStream=createReadStream(file,{start,end});fileStream.on('error',()=>res.destroy());res.on('close',()=>fileStream.destroy());fileStream.pipe(res);}}catch{res.writeHead(404).end();}return true;};}
// Each display owns one native process and AVPlayer. The shared lyric encoder is
// still reused, but choosing/restarting one route cannot replace another player.
function createNativeAirPlay({helper,root,createRenderer,createCredentials,revokeCredentials,networks,onDiagnostic=null,onEvent=null,onFocusOperator=null,onDelayChange=null,initialDelays=null,lookAhead=6,segmentSeconds=0.5,port=47834,platform=process.platform,spawnChild=spawn,now=()=>performance.now()}){
 let state='idle',error='',outputs=[],directory,server,heartbeat,credentials,stopping,starting,session=0;
 const streams=new Map(),resources=[],workers=[];
 let lastFailure=null,lastWriteIssue=null,writeRetries=0,ticks=0;
 const validDelay=value=>Number.isInteger(value)&&value>=0&&value<=MAX_DELAY_MS&&value%100===0,delays=[0,1,2].map(index=>validDelay(initialDelays?.[index])?initialDelays[index]:0);
 const streamFor=role=>[...streams.values()].find(stream=>stream.role===role);
 const routeFacts=worker=>({display:worker.display,state:worker.state,active:worker.active===true,playbackReady:worker.playbackReady===true,videoReady:worker.videoReady===true,advanced:worker.hasAdvanced===true,playbackSeconds:Math.round((worker.time||0)*10)/10,evidence:worker.evidence||null,stream:fetchSummary(streamFor(worker.role),now)});
 function record(type,fields={}){if(!onEvent)return;try{onEvent({at:new Date().toISOString(),type,...fields});}catch{}}
 const status=()=>({supported:platform==='darwin'&&existsSync(helper),state,error,diagnostics:{writeRetries,lastWriteIssue,lastFailure,streams:Object.fromEntries([...new Set(outputs)].map(role=>[role,fetchSummary(streamFor(role),now)]))},outputs:outputs.map((role,index)=>{
  const worker=workers[index];return {delayMs:delays[index],evidence:worker?.evidence||null,display:index+1,role,active:worker?.active===true,playbackReady:worker?.playbackReady===true,videoReady:worker?.videoReady===true,playbackSeconds:worker?.time||0,state:worker?.state||'preparing',error:worker?.error||'',processId:worker?.child?.pid||null,statusAgeMs:Number.isFinite(worker?.lastSeen)?Math.max(0,now()-worker.lastSeen):null,progressAgeMs:Number.isFinite(worker?.lastAdvance)?Math.max(0,now()-worker.lastAdvance):null};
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
 const fail=(message,detail=null)=>{error=message;lastFailure={at:new Date().toISOString(),message,detail};record('failure',{message,detail,routes:workers.map(routeFacts)});void stop().catch(()=>{state='idle';});};
 function monitor(child,onLine,isCurrent,onFailure=fail){let buffer='';child.stdout.on('data',chunk=>{
  if(!isCurrent())return;buffer+=chunk.toString();if(buffer.length>65536){onFailure('The native display helper returned an invalid response.');return;}
  let line;while((line=buffer.indexOf('\n'))>=0){const raw=buffer.slice(0,line);buffer=buffer.slice(line+1);try{onLine(JSON.parse(raw));}catch{onFailure('The native display helper returned an invalid response.');return;}}
 });child.on('error',()=>{if(isCurrent())onFailure('The native display helper could not start. Reinstall Lucent.');});}
 function requireDisplay(display){if(!Number.isInteger(display)||display<1||display>outputs.length)throw Error('Choose a configured AirPlay display.');return workers[display-1];}
 function markFailed(worker,message){if(worker.state!=='failed')record('route-failed',{message,...routeFacts(worker)});worker.state='failed';worker.error=message;worker.active=false;worker.playbackReady=false;worker.videoReady=false;worker.generation++;const child=worker.child;worker.child=null;worker.closing=Promise.all([closeChild(child),worker.closing]);}
 function updateWorker(worker,message){
  const before=worker.state,wasActive=worker.active===true;
  try{applyWorkerMessage(worker,message);}finally{if(worker.state!=='failed'&&(worker.state!==before||(worker.active===true)!==wasActive))record('route',{from:before,...routeFacts(worker)});}
 }
 function applyWorkerMessage(worker,message){
  if(message.protocol!==2||message.display!==worker.display||message.pid!==worker.child?.pid)throw Error('Invalid route identity.');
  if(message.type==='route-ready'){worker.state='choosing';worker.lastSeen=now();return;}
  if(message.type==='select'){const display=message.nextDisplay;requireDisplay(display);void select(display).catch(()=>{});return;}
  if(message.type==='operator'){onFocusOperator?.();return;}
  if(message.type==='error'){markFailed(worker,'This AirPlay player could not start. Retry this display.');return;}
  if(message.type!=='route-status'||!['active','ready','videoReady','waiting','failed'].every(key=>typeof message[key]==='boolean')||!Number.isFinite(message.time)||message.time<0)throw Error('Invalid route status.');
  const stamp=now(),wasActive=worker.active,advanced=message.time>worker.time+0.05;
  worker.lastSeen=stamp;worker.active=message.active;worker.playbackReady=message.ready;worker.videoReady=message.videoReady;worker.time=message.time;worker.evidence=safeEvidence(message.evidence);
  if(message.failed){markFailed(worker,'The video player failed. Retry this display; other displays remain connected.');return;}
  if(message.active&&!wasActive){worker.lastAdvance=stamp;worker.hasAdvanced=false;}
  if(message.active&&wasActive&&advanced){worker.lastAdvance=stamp;worker.hasAdvanced=true;}
  if(message.active){worker.hadRoute=true;worker.state=stamp-worker.lastAdvance>stallLimit(worker)?'stalled':message.ready&&worker.hasAdvanced&&!message.waiting?'playing':'waiting';worker.error=worker.state==='stalled'?'Video stopped advancing. Retry this display.':'';}
  else{worker.state=worker.hadRoute?'disconnected':'choosing';worker.error=worker.hadRoute?'AirPlay disconnected. Choose the receiver again.':'';}
 }
 async function launchWorker(worker,show,current){
  try{
  const old=worker.child;worker.child=null;const generation=++worker.generation;
  worker.state='preparing';worker.error='';worker.active=false;worker.playbackReady=false;worker.videoReady=false;worker.time=0;worker.hasAdvanced=false;worker.hadRoute=false;worker.evidence=null;worker.lastAdvance=now();worker.lastSeen=now();
  worker.closing=Promise.all([closeChild(old),worker.closing]);await worker.closing;
  const isCurrent=()=>session===current&&worker.generation===generation&&workers[worker.display-1]===worker;
  const check=()=>{if(!isCurrent())throw Error('AirPlay display preparation cancelled.');};check();
  await writeFile(worker.config,JSON.stringify({display:worker.display,count:outputs.length,show,outputs:[{url:worker.url}]}),{mode:0o600});check();
  const child=spawnChild(helper,['routes',worker.config],{stdio:['pipe','pipe','ignore'],env:{PATH:'/usr/bin:/bin',HOME:os.homedir()}});worker.child=child;
  const failure=message=>{if(isCurrent())markFailed(worker,message);};
  child.stdin.on('error',()=>failure('AirPlay player closed. Retry this display.'));
  child.on('exit',()=>failure('AirPlay player closed. Retry this display; other displays remain connected.'));
  monitor(child,message=>updateWorker(worker,message),isCurrent,failure);
  const deadline=Date.now()+30000;while(worker.state==='preparing'){check();if(Date.now()>deadline){failure('AirPlay player did not respond. Retry this display.');break;}await new Promise(resolve=>setTimeout(resolve,50));}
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
   // One renderer per role; one encoder per display. A display's frames can be
   // held back before encoding, so receivers with different buffering can be
   // lined up live without the receiver ever seeing its stream change.
   const urls=[],feeds={};
   for(const role of [...new Set(outputs)]){
    const feed={latest:Buffer.alloc(FRAME_BYTES),fetch:{self:{count:0,last:null},remote:{count:0,last:null},peers:new Map()}},resource={encoder:null,renderer:null,timer:null};feeds[role]=feed;resources.push(resource);
    const renderer=await createRenderer(role,credentials[role],image=>{if(image.length===FRAME_BYTES)feed.latest=image;},()=>{if(current===session)fail('A wireless renderer stopped. Reopen wireless outputs.');});if(current!==session){renderer.close();throw Error('Wireless preparation cancelled.');}resource.renderer=renderer;
    // One slow answer is not a frozen renderer: two in a row stop the outputs.
    let healthBusy=false,missed=0;resource.healthTimer=setInterval(async()=>{if(healthBusy||current!==session||!renderer.probe)return;healthBusy=true;try{if(!await renderer.probe())throw Error('unresponsive');missed=0;}catch{if(current===session&&++missed>=2)fail('A wireless video renderer is unresponsive. Outputs stopped; reopen wireless outputs.');}finally{healthBusy=false;}},1000);
   }
   for(const [index,role] of outputs.entries()){
    const streamDirectory=path.join(directory,'display-'+(index+1)),feed=feeds[role];await mkdir(streamDirectory,{mode:0o700});check();const capability=randomBytes(32).toString('hex');streams.set(capability,{directory:streamDirectory,role,fetch:feed.fetch,ahead:Array.isArray(lookAhead)?lookAhead[index]||0:lookAhead,segmentSeconds});urls[index]='http://'+host+':'+port+'/cast/'+capability+'/live.m3u8';
    const encoder=spawnChild(helper,['encode',streamDirectory],{stdio:['pipe','pipe','ignore'],env:{PATH:'/usr/bin:/bin',HOME:os.homedir()}}),resource={encoder,renderer:null,timer:null};resources.push(resource);let blocked=false,sent=-1;const began=performance.now(),queue=[];
    encoder.stdin.on('error',()=>{if(current===session)fail('The video encoder disconnected. Reopen wireless outputs.');});encoder.stdin.on('drain',()=>{blocked=false;});encoder.on('exit',()=>{if(current===session)fail('The video encoder stopped. Reopen wireless outputs.');});monitor(encoder,message=>{if(current!==session)return;
     if(message.type==='write-retry'||message.type==='write-recovered'){const detail=safeDetail(message);writeRetries++;lastWriteIssue={at:new Date().toISOString(),recovered:message.type==='write-recovered',role,detail};record(message.type,{role,detail});return;}
     if(message.type==='error'){const detail=safeDetail(message.detail),text=encoderMessage(message.message);fail(text+writeCause(detail),detail&&{role,...detail});}
    },()=>current===session);
    resource.timer=setInterval(()=>{if(current!==session)return;const stamp=performance.now();queue.push([stamp,feed.latest]);while(queue.length>1&&(queue[1][0]<=stamp-delays[index]||queue.length>MAX_HELD_FRAMES))queue.shift();if(blocked)return;
     // Frame times follow the wall clock in exact 100 ms steps, so every segment is exactly half a second. Every missed step is filled, even after a long stall, because one absent frame would make a segment longer than the playlist promised.
     const due=Math.floor((stamp-began)/100);for(let frame=Math.max(sent+1,due-100);frame<=due&&!blocked;frame++){const header=Buffer.alloc(8);header.writeBigUInt64BE(BigInt(frame*100));blocked=!encoder.stdin.write(Buffer.concat([header,queue[0][1]]));sent=frame;}},50);
   }
   server=await startLocalServer(root,port,{host:'0.0.0.0',allowedHosts:['*'],localPeersOnly:true,requestHandler:streamHandler(streams,now)});check();
   // A random available port is used by isolated tests; production keeps its fixed port.
   if(port===0)urls.forEach((value,index)=>{urls[index]=value.replace(':0/',':'+server.address().port+'/');});
   const deadline=Date.now()+30000;for(const index of outputs.keys()){check();while(!existsSync(path.join(directory,'display-'+(index+1),'live.m3u8'))){check();if(Date.now()>deadline)throw Error('Video preparation timed out. Stop and retry wireless outputs.');await new Promise(resolve=>setTimeout(resolve,100));}}
   outputs.forEach((role,index)=>workers.push({display:index+1,role,url:urls[index],config:path.join(directory,'display-'+(index+1)+'.json'),generation:0,child:null,state:'preparing',error:'',hadRoute:false,restarting:false}));
   onDiagnostic?.({directory,outputs:outputs.map((role,index)=>({role,url:urls[index],display:index+1}))});
   heartbeat=setInterval(()=>{
    if(current!==session)return;
    if(++ticks%15===0)record('snapshot',{state,routes:workers.map(routeFacts)});
    try{if(!networks().some(value=>new URL(value.url).hostname===host)){fail('The host network changed. Wireless outputs stopped; choose receivers again on the new network.');return;}
     for(const worker of workers){if(!worker.child||worker.restarting||worker.state==='preparing')continue;if(now()-worker.lastSeen>5000){markFailed(worker,'This AirPlay player stopped responding. Retry this display; other displays remain connected.');continue;}if(worker.active&&now()-worker.lastAdvance>stallLimit(worker)){worker.state='stalled';worker.error='Video stopped advancing. Retry this display.';}if(!worker.child.stdin.destroyed)worker.child.stdin.write('ping\n');}
    }catch{fail('The host network could not be verified. Check the connection and reopen wireless outputs.');}
   },1000);
   const launched=await Promise.allSettled(workers.map((worker,index)=>launchWorker(worker,index===0,current)));check();
   if(launched.every(value=>value.status==='rejected'))throw Error('AirPlay players could not start. Stop and retry wireless outputs.');state='ready';record('ready',{count:outputs.length});return status();
  }catch(reason){await stop();error=reason.message;throw reason;}
 }
 function setDelay(display,delayMs){if(!Number.isInteger(display)||display<1||display>3)throw Error('Choose a configured AirPlay display.');if(!validDelay(delayMs))throw Error('Choose a delay between 0 and 4 seconds.');delays[display-1]=delayMs;record('delay',{display,delayMs});try{onDelayChange?.([...delays]);}catch{}return status();}
 function start(args){if(starting)return Promise.reject(Error('Wireless outputs are still preparing.'));starting=prepare(args).finally(()=>{starting=null;});return starting;}
 return {status,start,stop,select,reconnect,setDelay};
}
module.exports={createNativeAirPlay,streamHandler,aheadPlaylist,createDiagnosticLog,safeDetail,safeEvidence,FRAME_BYTES};
