const {spawn}=require('node:child_process');
const {EventEmitter}=require('node:events');
const {mkdtemp,writeFile,rm}=require('node:fs/promises');
const os=require('node:os');const path=require('node:path');
const namespaces={receiver:'urn:x-cast:com.google.cast.receiver',media:'urn:x-cast:com.google.cast.media',connection:'urn:x-cast:com.google.cast.tp.connection'};
class NativeCastClient extends EventEmitter {
 constructor({helper,host,fingerprint='',spawnHelper=spawn,timeout=10000}){super();Object.assign(this,{helper,host,fingerprint,spawnHelper,timeout});this.pending=new Map();this.counter=0;this.closed=false;this.ready=false;this.buffer='';this.sessionId=null;}
 async open(){
  this.directory=await mkdtemp(path.join(os.tmpdir(),'lucent-cast-channel-'));
  const config=path.join(this.directory,'receiver.json');await writeFile(config,JSON.stringify({host:this.host,fingerprint:this.fingerprint}),{mode:0o600});
  try{return await new Promise((resolve,reject)=>{
   this.authResolve=resolve;this.authReject=reject;
   this.authTimer=setTimeout(()=>{this.fail('Receiver authentication timed out. Check the TV, network and computer clocks.');},this.timeout);
   const environment={TEMP:os.tmpdir(),TMP:os.tmpdir()};for(const name of ['SystemRoot','SYSTEMROOT','WINDIR'])if(process.env[name])environment[name]=process.env[name];
   this.child=this.spawnHelper(this.helper,['connect',config],{stdio:['pipe','pipe','ignore'],windowsHide:true,cwd:this.directory,env:environment});
   this.child.on('error',()=>this.fail('The built-in Cast helper could not start. Reinstall this Lucent download.'));
   this.child.on('exit',()=>this.fail('Cast receiver disconnected.'));
   this.child.stdin.on('error',()=>this.fail('The Cast control channel closed.'));
   this.child.stdout.on('data',chunk=>this.received(chunk));
   this.parentTimer=setInterval(()=>{try{this.write({type:'ping'});}catch{this.fail('The Cast control channel stopped.');}},1000);
  });}catch(error){await this.close();throw error;}
 }
 received(chunk){
  this.buffer+=chunk.toString();if(Buffer.byteLength(this.buffer)>256*1024){this.fail('The Cast helper returned too much data.');return;}
  let end;while((end=this.buffer.indexOf('\n'))>=0){const line=this.buffer.slice(0,end);this.buffer=this.buffer.slice(end+1);let message;try{message=JSON.parse(line);}catch{this.fail('Invalid Cast helper response.');return;}
   if(message.type==='error'){this.fail(typeof message.message==='string'?message.message.slice(0,300):'Native Cast failed.');return;}
   if(message.type==='authenticated'){
    if(this.ready||!/^[a-f0-9]{64}$/.test(message.fingerprint)||this.fingerprint&&this.fingerprint!==message.fingerprint){this.fail('The receiver identity could not be verified.');return;}
    this.ready=true;this.fingerprint=message.fingerprint;clearTimeout(this.authTimer);this.authResolve?.(message.fingerprint);this.authResolve=null;this.authReject=null;continue;
   }
   if(message.type!=='message'||!this.ready||!Object.values(namespaces).includes(message.namespace)||!message.payload||typeof message.payload!=='object')continue;
   const pending=this.pending.get(message.payload.requestId);
   if(pending&&pending.namespace===message.namespace&&pending.destination===message.source){clearTimeout(pending.timer);this.pending.delete(message.payload.requestId);if(['LAUNCH_ERROR','LOAD_FAILED','INVALID_REQUEST','LOAD_CANCELLED'].includes(message.payload.type))pending.reject(Error('Receiver rejected the video. It may need internet access to start its Cast receiver.'));else pending.resolve(message.payload);}
   this.emit('message',message);
  }
 }
 write(message){if(this.closed||!this.child?.stdin?.writable)throw Error('Cast receiver disconnected.');const data=JSON.stringify(message)+'\n';if(Buffer.byteLength(data)>65536||this.child.stdin.writableLength>256*1024)throw Error('Cast control channel is busy.');this.child.stdin.write(data);}
 send(namespace,payload,destination='receiver-0'){if(!this.ready)throw Error('Authenticate the receiver first.');this.write({type:'send',namespace,payload,destination});}
 request(namespace,payload,destination='receiver-0'){
  if(this.closed||this.pending.size>=16)return Promise.reject(Error('Cast receiver disconnected or busy.'));
  return new Promise((resolve,reject)=>{const requestId=++this.counter,timer=setTimeout(()=>{this.pending.delete(requestId);reject(Error('Cast receiver response timed out.'));},this.timeout);this.pending.set(requestId,{namespace,destination,resolve,reject,timer});try{this.send(namespace,{...payload,requestId},destination);}catch(error){clearTimeout(timer);this.pending.delete(requestId);reject(error);}});
 }
 async play(url){
  const reply=await this.request(namespaces.receiver,{type:'LAUNCH',appId:'CC1AD845'}),application=reply.status?.applications?.find(app=>app.appId==='CC1AD845');
  if(!application?.transportId||!application.sessionId)throw Error('The receiver could not start its media app. It may need internet access.');
  this.transportId=application.transportId;this.sessionId=application.sessionId;this.send(namespaces.connection,{type:'CONNECT'},this.transportId);
  const loaded=await this.request(namespaces.media,{type:'LOAD',autoplay:true,currentTime:0,media:{contentId:url,contentType:'application/x-mpegURL',streamType:'LIVE',hlsSegmentFormat:'FMP4',hlsVideoSegmentFormat:'FMP4',metadata:{metadataType:0,title:'Lucent live display'}}},this.transportId);
  const status=loaded.status?.[0];if(!Number.isSafeInteger(status?.mediaSessionId))throw Error('The receiver did not accept the video feed.');this.mediaSessionId=status.mediaSessionId;return status;
 }
 async playback(){const reply=await this.request(namespaces.media,{type:'GET_STATUS'},this.transportId);const status=reply.status?.find(item=>item.mediaSessionId===this.mediaSessionId);if(!status)throw Error('This receiver’s playback was replaced. Reconnect it when available.');return status;}
 fail(message){if(this.closed)return;this.closed=true;this.ready=false;clearInterval(this.parentTimer);clearTimeout(this.authTimer);this.authReject?.(Error(message));this.authReject=null;for(const pending of this.pending.values()){clearTimeout(pending.timer);pending.reject(Error(message));}this.pending.clear();this.child?.stdin.end();this.emit('disconnected',message);}
 async close(){
  this.fail('Cast receiver disconnected.');const child=this.child;this.child=null;
  if(child&&child.exitCode===null&&child.signalCode===null)await new Promise(resolve=>{const timer=setTimeout(()=>{child.kill();resolve();},1500);child.once('exit',()=>{clearTimeout(timer);resolve();});});
  if(this.directory){await rm(this.directory,{recursive:true,force:true});this.directory=null;}
 }
 async stop(){let timer;try{if(this.sessionId&&!this.closed){const attempt=(async()=>{const status=await this.request(namespaces.receiver,{type:'GET_STATUS'});if(status.status?.applications?.some(app=>app.sessionId===this.sessionId))await this.request(namespaces.receiver,{type:'STOP',sessionId:this.sessionId});})();await Promise.race([attempt,new Promise(resolve=>{timer=setTimeout(resolve,1500);})]);}}catch{/* Do not stop another user's receiver session. */}finally{clearTimeout(timer);await this.close();}}
}
module.exports={NativeCastClient,namespaces};
