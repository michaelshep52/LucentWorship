const {existsSync,readFileSync,writeFileSync,renameSync}=require('node:fs');
const {mkdtemp,mkdir,rm}=require('node:fs/promises');
const {randomBytes}=require('node:crypto');
const os=require('node:os');const path=require('node:path');
const {discoverReceivers}=require('./cast-discovery.cjs');
const {NativeCastClient}=require('./cast-client.cjs');
const {createMediaWriter,mediaHandler}=require('./cast-media.cjs');
const {startLocalServer}=require('./server.cjs');
const {privateIP}=require('./secure-phone.cjs');const {sameSubnet}=require('./network.cjs');
function createNativeChromecast({helper,root,directory,networks,createRenderer,createCredentials,revokeCredentials,discover=discoverReceivers,makeClient=options=>new NativeCastClient(options),port=47835,platform=process.platform,onDiagnostic=null}){
 const settingsFile=path.join(directory,'cast-settings.json');let saved={assignments:[]};
 try{const value=JSON.parse(readFileSync(settingsFile,'utf8'));if(Array.isArray(value.assignments)&&value.assignments.length<=3&&value.assignments.every(s=>/^[-a-zA-Z0-9]{8,100}$/.test(s.id)&&/^[a-f0-9]{64}$/.test(s.fingerprint)))saved=value;}catch{}
 let state='idle',error='',receivers=[],outputs=[],streams=new Map(),resources=[],temporary,server,credentials,monitor,receiverMonitor,scanPromise,starting,stopping,session=0,senderHost='';
 const supported=()=>['win32','darwin'].includes(platform)&&existsSync(helper);
 const status=()=>({supported:supported(),state,error,scanning:Boolean(scanPromise),receivers:receivers.map(({id,label,model,host})=>({id,label,model,host})),sender:state==='idle'?'':senderHost,savedAssignments:saved.assignments.map(({id})=>id),outputs:outputs.map(o=>({display:o.display,role:o.role,receiver:o.receiver.id,label:o.receiver.label,state:o.state,error:o.error||'',fetching:Boolean(o.stream?.lastFetch.get(o.receiver.host)>Date.now()-5000),statusAgeMs:Number.isFinite(o.lastStatus)?Math.max(0,performance.now()-o.lastStatus):null}))});
 const save=()=>{writeFileSync(settingsFile+'.tmp',JSON.stringify(saved),{mode:0o600});renameSync(settingsFile+'.tmp',settingsFile);};
 async function scan(){if(!supported())throw Error('Install the supported native Cast build for this computer.');if(scanPromise)return scanPromise;scanPromise=(async()=>{try{receivers=await discover();return status();}catch{throw Error('Cast discovery failed. Allow Lucent on the private network and check that the TVs share this Wi-Fi.');}finally{scanPromise=null;}})();return scanPromise;}
 async function stop(){if(stopping)return stopping;stopping=(async()=>{
  ++session;state='stopping';clearInterval(monitor);clearInterval(receiverMonitor);monitor=null;receiverMonitor=null;
  // Revoke live media immediately; a missing receiver must not delay local shutdown.
  const clients=outputs.map(o=>o.client);outputs=[];
  streams.clear();if(server){server.closeAllConnections?.();await new Promise(resolve=>server.close(resolve));server=null;}
  for(const resource of resources.splice(0)){try{await resource.renderer?.close();}catch(reason){error='A native output could not close cleanly. Restart Lucent before reconnecting.';}await resource.writer.close();}
  await Promise.all(clients.map(client=>client?.stop().catch(()=>{})));
  if(credentials){try{revokeCredentials(credentials);}catch{}credentials=null;}
  if(temporary){await rm(temporary,{recursive:true,force:true,maxRetries:3,retryDelay:100});temporary=null;}state='idle';
 })().finally(()=>{stopping=null;});return stopping;}
 const fatal=message=>{error=String(message).slice(0,300);void stop().catch(()=>{state='idle';});};
 async function connectOutput(output,current){
  const pin=saved.assignments.find(s=>s.id===output.receiver.id)?.fingerprint||'';
  const client=makeClient({helper,host:output.receiver.host,fingerprint:pin});output.client=client;output.state='authenticating';output.error='';
  client.on('disconnected',message=>{if(current!==session)return;output.state='disconnected';output.error=message;});
  try{const fingerprint=await client.open();if(current!==session){await client.close();throw Error('Cast connection cancelled.');}
   if(outputs.some(other=>other!==output&&other.fingerprint===fingerprint))throw Error('Two choices refer to the same physical receiver. Select different TVs.');
   output.fingerprint=fingerprint;output.state='loading';const playback=await client.play(output.url);
   if(current!==session){await client.stop();throw Error('Cast connection cancelled.');}
   if(!['PLAYING','BUFFERING','PAUSED'].includes(playback.playerState))throw Error('Receiver did not begin loading its video feed.');output.lastStatus=performance.now();output.state=playback.playerState==='PLAYING'?'playing':'loading';
  }catch(reason){await client.close();output.state='disconnected';output.error=reason.message;throw reason;}
 }
 async function prepare({assignments,count,credential,network}={}){
  if(!supported())throw Error('This package does not include the native Cast sender.');
  if(![1,2,3].includes(count)||!Array.isArray(assignments)||assignments.length!==count||new Set(assignments).size!==count)throw Error('Choose a different receiver for every configured display.');
  const selected=assignments.map(id=>receivers.find(receiver=>receiver.id===id&&Date.now()-receiver.lastSeen<120000));if(selected.some(value=>!value))throw Error('Find displays again, then choose the TVs on this network.');if(new Set(selected.map(r=>r.host)).size!==count)throw Error('Each output needs a different physical Cast receiver.');
  await stop();const current=++session;state='preparing';error='';
  const check=()=>{if(current!==session)throw Error('Cast preparation cancelled.');};
  try{
   const choices=networks().filter(n=>privateIP(new URL(n.url).hostname)&&!new URL(n.url).hostname.startsWith('127.'));
   // The TVs fetch video from this address, so it must be on their network. A
   // Windows PC often also has a Hyper-V/VPN address that the TVs cannot reach.
   const reaches=n=>selected.every(r=>sameSubnet(new URL(n.url).hostname,r.host,n.netmask));
   const address=choices.find(n=>new URL(n.url).hostname===network&&reaches(n))||choices.find(reaches)||choices.find(n=>new URL(n.url).hostname===network)||choices[0];if(!address)throw Error('Connect this host and the TVs to the same private network.');senderHost=new URL(address.url).hostname;
   credentials=createCredentials(credential);temporary=await mkdtemp(path.join(os.tmpdir(),'lucent-cast-video-'));check();
   const roles=count===3?['audience','audience','aux']:Array(count).fill('audience'),roleStreams=new Map();
   for(const role of [...new Set(roles)]){
    const streamDirectory=path.join(temporary,role==='aux'?'chords':'lyrics');await mkdir(streamDirectory,{mode:0o700});check();
    const capability=randomBytes(32).toString('hex'),stream={directory:streamDirectory,peers:new Set(selected.filter((_,index)=>roles[index]===role).map(r=>r.host)),lastFetch:new Map()};streams.set(capability,stream);roleStreams.set(role,{stream,url:`http://${senderHost}:${port}/cast/${capability}/live.m3u8`});
    const writer=createMediaWriter(streamDirectory,{onError:message=>{if(current===session)fatal(message);}}),resource={writer,renderer:null};resources.push(resource);
    const renderer=await createRenderer(role,credentials[role],packet=>{if(current!==session)return;try{writer.packet(packet);}catch(reason){fatal(reason.message);}},()=>{if(current===session)fatal('A native Cast renderer stopped. Reconnect displays.');});if(current!==session){renderer.close();throw Error('Cast preparation cancelled.');}resource.renderer=renderer;
   }
   server=await startLocalServer(root,port,{host:'0.0.0.0',allowedHosts:['*'],localPeersOnly:true,requestHandler:mediaHandler(streams)});check();
   const deadline=Date.now()+15000;while(!resources.every(r=>r.writer.ready())){check();if(Date.now()>deadline)throw Error('The built-in encoder could not prepare video. Check Windows media support and retry.');await new Promise(resolve=>setTimeout(resolve,100));}
   outputs=selected.map((receiver,index)=>({display:index+1,role:roles[index],receiver,...roleStreams.get(roles[index]),state:'connecting',client:null,error:''}));
   // Sequential connection avoids launching unbounded native processes and cleanly rolls back partial setup.
   for(const output of outputs){await connectOutput(output,current);check();}
   saved={assignments:outputs.map(o=>({id:o.receiver.id,fingerprint:o.fingerprint}))};save();state='ready';
   onDiagnostic?.({directory:temporary,outputs:outputs.map(o=>({role:o.role,url:o.url})),resources});
   let busy=false;monitor=setInterval(async()=>{
    if(busy||current!==session)return;busy=true;
    try{
     if(!networks().some(n=>new URL(n.url).hostname===senderHost))throw Error('The host network changed. Find displays and reconnect on the new network.');
     for(const resource of resources)if(Date.now()-resource.writer.lastPacket()>3500||!await resource.renderer.probe())throw Error('Native Cast video stopped responding. Outputs stopped; reconnect displays.');
    }catch(reason){if(current===session)fatal(reason.message);}finally{busy=false;}
   },1000);
   // Receiver RPC latency must never delay the renderer/network watchdog.
   receiverMonitor=setInterval(()=>{for(const output of outputs){
    if(output.polling||output.client.closed||!output.client.mediaSessionId||!['playing','loading'].includes(output.state))continue;output.polling=true;
    void(async()=>{try{const playback=await output.client.playback();if(current!==session)return;if(playback.playerState==='IDLE')throw Error('Receiver playback stopped. Reconnect this display.');output.lastStatus=performance.now();output.state=playback.playerState==='PLAYING'?'playing':'loading';}catch(reason){if(current===session){output.error=reason.message;output.state='disconnected';await output.client.close();}}finally{output.polling=false;}})();
   }},1000);
   return status();
  }catch(reason){await stop();error=reason.message;throw reason;}
 }
 function start(args){if(starting)return Promise.reject(Error('Displays are still connecting.'));starting=prepare(args).finally(()=>{starting=null;});return starting;}
 async function reconnect(display){if(state!=='ready')throw Error('Connect the display setup first.');const current=session,output=outputs.find(o=>o.display===display);if(!output)throw Error('Choose an existing output.');const receiver=receivers.find(r=>r.id===output.receiver.id&&Date.now()-r.lastSeen<120000);if(!receiver)throw Error('Find displays again before reconnecting.');await output.client.stop();if(current!==session||state!=='ready'||!outputs.includes(output))throw Error('The display setup changed; reconnect was cancelled.');output.stream.peers.delete(output.receiver.host);output.receiver=receiver;output.stream.peers.add(receiver.host);await connectOutput(output,current);return status();}
 async function forget(){if(state!=='idle')throw Error('Disconnect displays before forgetting saved identities.');saved={assignments:[]};save();return status();}
 return {status,scan,start,stop,reconnect,forget};
}
module.exports={createNativeChromecast};
