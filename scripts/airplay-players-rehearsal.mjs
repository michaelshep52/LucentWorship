/** Real native players with generated pixels only; never opens an installed library. */
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {spawn,execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {readFile,writeFile,mkdtemp,cp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {resolve,dirname} from 'node:path';
// Slow CI machines (GitHub's Intel Macs have no GPU) set LUCENT_TIMING_SCALE to
// give rendering and encoding more time. No check is skipped or relaxed.
const timingScale=Math.min(5,Math.max(1,Number(process.env.LUCENT_TIMING_SCALE)||1));
const {createNativeAirPlay,FRAME_BYTES}=createRequire(import.meta.url)('../desktop/native-airplay.cjs');
if(process.platform!=='darwin')throw Error('Run native AirPlay players on macOS.');
const sourceHelper=resolve(process.env.LUCENT_NATIVE_HELPER||'release/Lucent Worship Local-darwin-'+process.arch+'/Lucent Worship Local.app/Contents/Resources/Lucent Native.app/Contents/MacOS/LucentNative'),sourceBundle=dirname(dirname(dirname(sourceHelper)));
if(!sourceBundle.endsWith('.app'))throw Error('Use the packaged native helper app for rehearsal.');
// As with the app rehearsal, leave file-provider/Finder metadata behind in the
// source checkout. The private copy retains identical executable bytes and must
// pass its existing signature; no trust setting or protection is changed.
const temporary=await mkdtemp(join(tmpdir(),'lucent-route-helper-copy-')),bundle=join(temporary,'Lucent AirPlay Rehearsal.app'),helper=join(bundle,'Contents/MacOS/LucentNative');
try{await cp(sourceBundle,bundle,{recursive:true,verbatimSymlinks:true});assert.deepEqual(await readFile(helper),await readFile(sourceHelper));await promisify(execFile)('/usr/bin/codesign',['--verify','--deep','--strict',bundle],{timeout:30000*timingScale,maxBuffer:4096});}catch(error){await rm(temporary,{recursive:true,force:true});throw error;}
const children=[],results=[],renderers=[];
let diagnostic,revoked=0,complete=false,nativeBoundaryVerified=false,initialIDs=[],recoveredIDs=[];
const waitFor=async(check,message)=>{const until=Date.now()+30000*timingScale;while(!check()){assert.ok(Date.now()<until,message+' '+JSON.stringify(manager.status()));await new Promise(resolve=>setTimeout(resolve,200));}};
const manager=createNativeAirPlay({helper,root:resolve('dist'),port:0,networks:()=>[{url:'http://127.0.0.1:47834'}],createCredentials:()=>({audience:'synthetic-lyrics-only',aux:'synthetic-chords-only'}),revokeCredentials:()=>revoked++,onDiagnostic:value=>{diagnostic=value;},
 spawnChild:(file,args,options)=>{const child=spawn(file,args,options);children.push({child,args});return child;},
 createRenderer:async(role,_key,onPaint)=>{const color=role==='audience'?[51,34,17,255]:[17,51,34,255],frame=Buffer.alloc(FRAME_BYTES,Buffer.from(color));for(let row=300;row<400;row++)frame.fill(255,(row*1280+300)*4,(row*1280+980)*4);onPaint(frame);const renderer={role,closed:false,probe:async()=>true,close(){this.closed=true;}};renderers.push(renderer);return renderer;}
});
try{
 const invalid=await mkdtemp(join(tmpdir(),'lucent-route-boundary-'));
 try{for(const value of [
  {display:1,count:2,outputs:[{url:'http://10.0.0.1.attacker.invalid:47834/cast/'+'a'.repeat(64)+'/live.m3u8'}]},
  {display:1,count:2,outputs:[{url:'http://1.1.1.1:47834/cast/'+'a'.repeat(64)+'/live.m3u8'}]},
  {display:1,count:2,outputs:[{url:'http://127.0.0.1:47834/api/hub/command'}]},
  {display:1,count:2,outputs:[{url:'http://127.0.0.1:47834/cast/'+'a'.repeat(64)+'/live.m3u8?credential=synthetic'}]},
  {display:1,count:2,outputs:[{url:'http://127.0.0.1:47834/cast/'+'a'.repeat(64)+'/live.m3u8'},{url:'http://127.0.0.1:47834/cast/'+'a'.repeat(64)+'/live.m3u8'}]},
  'x'.repeat(16385)
 ]){
  const config=join(invalid,'route.json');await writeFile(config,typeof value==='string'?value:JSON.stringify(value),{mode:0o600});const child=spawn(helper,['routes-snapshot',config],{stdio:['ignore','pipe','ignore']});let reply='';child.stdout.on('data',chunk=>{reply+=String(chunk);});const timeout=setTimeout(()=>child.kill('SIGKILL'),10000);let closed;try{closed=await new Promise((resolve,reject)=>{child.once('error',reject);child.once('exit',(code,signal)=>resolve({code,signal}));});}finally{clearTimeout(timeout);}assert.equal(closed.signal,null,'Unsafe config helper did not exit: '+reply.slice(-300));assert.equal(closed.code,2);const messages=reply.trim().split('\n').filter(Boolean).map(line=>JSON.parse(line));assert.ok(messages.some(message=>message.type==='error'),'Unsafe native route config was not rejected');assert.ok(!messages.some(message=>message.type==='snapshot'||message.type==='route-ready'));
 }}finally{await rm(invalid,{recursive:true,force:true});}
 nativeBoundaryVerified=true;results.push('The real native helper rejects public/DNS-suffix hosts, non-video URLs, query credentials, shared-player configs and oversized configuration before creating a player.');
 const started=await manager.start({count:3,credential:'synthetic'});initialIDs=started.outputs.map(output=>output.processId);assert.equal(new Set(initialIDs).size,3);assert.ok(initialIDs.every(pid=>Number.isInteger(pid)&&pid>0));
 assert.deepEqual(started.outputs.map(output=>output.role),['audience','audience','aux']);assert.notEqual(diagnostic.outputs[0].url,diagnostic.outputs[1].url);assert.notEqual(diagnostic.outputs[0].url,diagnostic.outputs[2].url);
 await waitFor(()=>manager.status().outputs.every(output=>output.playbackReady&&output.videoReady&&output.playbackSeconds>0.2),'All separate players must decode video, including hidden pickers.');
 results.push('Three distinct native helper processes decode live H.264 video; each display has its own encoder, lyrics share one renderer and chords use a separate feed.');
 const before=manager.status().outputs.map(output=>output.playbackSeconds);await manager.select(2);await waitFor(()=>manager.status().outputs.every((output,index)=>output.playbackSeconds>before[index]+0.5),'Changing the visible picker must not pause another player.');assert.deepEqual(manager.status().outputs.map(output=>output.processId),initialIDs);
 results.push('Choosing display 2 hides the previous picker while all three original players continue advancing.');
 const target=children.find(entry=>entry.child.pid===initialIDs[1]);assert.equal(target.args[0],'routes');target.child.kill('SIGTERM');await waitFor(()=>manager.status().outputs[1].state==='failed','Killed player must be marked failed.');
 const survivors=manager.status().outputs;assert.equal(survivors[0].processId,initialIDs[0]);assert.equal(survivors[2].processId,initialIDs[2]);assert.equal(revoked,0);const times=survivors.map(output=>output.playbackSeconds);
 await waitFor(()=>[0,2].every(index=>manager.status().outputs[index].playbackSeconds>times[index]+0.5),'Surviving players must continue after another player exits.');
 await manager.reconnect(2);await waitFor(()=>manager.status().outputs.every(output=>output.playbackReady&&output.videoReady&&output.playbackSeconds>0.2),'The replacement player must decode its live feed.');recoveredIDs=manager.status().outputs.map(output=>output.processId);assert.equal(recoveredIDs[0],initialIDs[0]);assert.notEqual(recoveredIDs[1],initialIDs[1]);assert.equal(recoveredIDs[2],initialIDs[2]);assert.equal(renderers.length,2);assert.equal(revoked,0);
 results.push('A real player termination and targeted retry replace only display 2; display 1 and the chord player retain their processes and advancing video.');
 const feed=diagnostic.outputs[0].url;assert.equal((await fetch(feed)).status,200);await manager.stop();assert.equal(revoked,1);assert.ok(renderers.every(renderer=>renderer.closed));await assert.rejects(fetch(feed));assert.ok(children.every(({child})=>child.exitCode!==null||child.signalCode));
 results.push('Disconnect stops every owned helper, revokes only the native credentials and closes the temporary video endpoint.');complete=true;
}finally{
 await manager.stop();for(const {child}of children)if(child.exitCode===null&&!child.signalCode)child.kill('SIGKILL');
 await writeFile('evidence/airplay-player-isolation-darwin-'+process.arch+'.json',JSON.stringify({date:new Date().toISOString(),status:complete?'passed':'failed',validationVersion:1,nativeBoundaryVerified,bundleSignatureVerified:true,helperSHA256:createHash('sha256').update(await readFile(helper)).digest('hex'),initialWorkerIDs:initialIDs,recoveredWorkerIDs:recoveredIDs,results,limits:['Generated pixels and temporary native players only; no installed app or saved library opened.','No physical AirPlay receiver was selected. Isolation and decoded playback are proved; simultaneous wireless TV playback still requires venue rehearsal.','A private signature-verified helper copy has identical executable bytes; the source download is not changed.']},null,2)+'\n');
 await rm(temporary,{recursive:true,force:true});
}
for(const result of results)console.log('PASS '+result);
