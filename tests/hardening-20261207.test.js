import test from 'node:test';import assert from 'node:assert/strict';import {createRequire} from 'node:module';
import {assertBackupFileSizes,assertBackupTextSizes,readDocumentBackupFiles,MAX_BACKUP_BYTES} from '../src/lib/local-library/backup-limits.js';
import {inspectLocalLibraryBackup} from '../src/lib/local-library/repository.js';
const require=createRequire(import.meta.url),{navigationAllowed,createReceiverGrant,receiverRequestAllowed}=require('../desktop/renderer-policy.cjs'),{createNativeAudienceBridge}=require('../desktop/native-audience.cjs'),{sanitizeAudienceFrame}=require('../server/hub.cjs');
const origin='http://127.0.0.1:47831',session='11111111-1111-4111-8111-111111111111',other='22222222-2222-4222-8222-222222222222',key='a'.repeat(64),mediaId='b'.repeat(64),ref={id:mediaId,size:4,type:'image/png',kind:'image',name:'Synthetic background'},state=(n=1)=>({version:1,session,type:'state',sequence:n,replyTo:null,blank:false,content:'Synthetic current lyrics',style:{background_media:ref}});
function bridge(){let now=0;const sent=[],controls=[],requests=[];const api=createNativeAudienceBridge({sanitizeFrame:sanitizeAudienceFrame,sendOperator:message=>controls.push(message),requestMedia:request=>requests.push(request),clock:()=>now});api.attach(10,session,message=>sent.push(message));return {api,sent,controls,requests,setTime:t=>now=t};}
test('a fresh local rehearsal blocks model work even while blank, and stop or expiry releases that gate',async()=>{
 const {createAssistant}=require('../server/assistant.cjs'),b=bridge();
 const assistant=createAssistant({directory:'/synthetic-model-never-opened',isLive:()=>b.api.isLive()});
 assert.equal(b.api.isLive(),false);b.api.publish(session,{...state(),blank:true});
 await assert.rejects(assistant.plan({prompt:'Synthetic draft',catalog:[]}),/Stop the live rehearsal/);
 b.setTime(3999);assert.equal(b.api.isLive(),true);b.setTime(4000);assert.equal(b.api.isLive(),false);
 b.setTime(-1);assert.equal(b.api.isLive(),false);b.setTime(0);b.api.publish(session,{...state(2),type:'stop'});assert.equal(b.api.isLive(),false);b.api.close();assistant.stop();
});
test('backup selections reject aggregate overload before any file is read and retain UTF-8 file boundaries',async()=>{
 let reads=0;const file={size:MAX_BACKUP_BYTES,text:async()=>{reads++;return '{}';}};await assert.rejects(readDocumentBackupFiles(Array(17).fill(file)),/256 MiB/);assert.equal(reads,0);assert.throws(()=>assertBackupFileSizes([{size:MAX_BACKUP_BYTES+1}]),/16 MiB/);assert.throws(()=>assertBackupFileSizes(Array(1025).fill(file)),/1,024/);
 assert.deepEqual(await readDocumentBackupFiles([{size:3,text:async()=>'€'}]),['€']);await assert.rejects(readDocumentBackupFiles([{size:1,text:async()=>'€'}]),/changed/);
 const text=' '.repeat(MAX_BACKUP_BYTES);assert.throws(()=>assertBackupTextSizes(Array(17).fill(text)),/256 MiB/);assert.throws(()=>inspectLocalLibraryBackup(Array(17).fill(text)),/256 MiB/);
});
test('multipart document counts are bounded across the whole set before restoration',()=>{
 const parts=[];for(let part=1;part<=6;part++){const records=Array.from({length:part===6?1:10000},(_,i)=>{const id='synthetic-'+(part*10000+i);return {key:'songs:'+id,collection:'songs',id,revision:1,deleted:false,updatedAt:'2026-12-07T00:00:00Z',document:{id,title:'Synthetic'}};});parts.push(JSON.stringify({format:'lucent-local-library',version:2,scope:'documents-only',backupId:'synthetic-set',partIndex:part,partCount:6,exportedAt:'2026-12-07T00:00:00Z',records}));}assert.throws(()=>inspectLocalLibraryBackup(parts),/50,000/);
});
test('native navigation keeps the editor in its operator window and refuses output privilege changes',()=>{
 assert.equal(navigationAllowed(origin+'/local-library',origin,true),true);assert.equal(navigationAllowed(origin+'/local-library?recover=1',origin,true),true);for(const path of ['/local-audience','/local-display']){assert.equal(navigationAllowed(origin+path,origin,false),true);assert.equal(navigationAllowed(origin+path,origin,true),false);}for(const url of [origin+'/local-library',origin+'/local-library?recover=1','https://attacker.example/local-display','file:///tmp/library',origin+'/local-display?inject=1'])assert.equal(navigationAllowed(url,origin,false),false);
});
test('a native receiver cannot proxy a request to a different host, port, credential or operator action',()=>{
 const grant=createReceiverGrant(origin+'/local-display#'+new URLSearchParams({hub:origin,key}),origin),request={url:origin,token:key,operation:'display.read'};assert.equal(receiverRequestAllowed(grant,request),true);assert.equal(receiverRequestAllowed(grant,{...request,operation:'media.get'}),true);
 for(const change of [{url:'http://127.0.0.1:9999'},{url:'https://attacker.example/'},{url:origin+'/private'},{url:'http://user:pass@127.0.0.1:47831/'},{token:'c'.repeat(64)},...['inventory','document.get','media.put','pair','live.start','assistant.plan'].map(operation=>({operation}))])assert.equal(receiverRequestAllowed(grant,{...request,...change}),false);
 assert.equal(receiverRequestAllowed(createReceiverGrant(origin+'/local-display',origin),request),false);assert.throws(()=>createReceiverGrant('https://attacker.example/local-display',origin));
});
test('native audience receives only a validated current frame; preview, notes and unknown fields are stripped',()=>{
 const{api,sent}=bridge();api.publish(session,{...state(),preview:'PRIVATE UPCOMING',operator_notes:'PRIVATE NOTE',style:{background_media:ref,operator_notes:'PRIVATE STYLE'}});assert.equal(sent.length,1);assert.doesNotMatch(JSON.stringify(sent),/PRIVATE/);assert.equal(sent[0].content,'Synthetic current lyrics');assert.throws(()=>api.publish(session,state()),/Old/);assert.throws(()=>api.publish(session,{...state(2),content:'x'.repeat(2001)}));api.publish(session,{...state(2),blank:true});assert.equal(sent.at(-1).content,'');assert.equal(sent.at(-1).style.background_media,undefined);api.close();
});
test('only the assigned audience can acknowledge or request a current frame, never publish or act as another output',()=>{
 const{api,controls}=bridge();api.publish(session,state());api.control(10,session,{version:1,session,type:'request',requestId:'synthetic-fresh'});assert.equal(controls[0].requestId,'synthetic-fresh');for(const action of [()=>api.control(11,session,{version:1,session,type:'request'}),()=>api.control(10,other,{version:1,session:other,type:'request'}),()=>api.control(10,session,state()),()=>api.control(10,session,{version:1,session,type:'ack',sequence:100})])assert.throws(action);api.close();
});
test('native audience media is bounded to the active frame and stale, changed, forged or closed requests fail closed',async()=>{
 const{api,requests,setTime}=bridge();api.publish(session,state());for(const args of [[11,session,mediaId,0],[10,other,mediaId,0],[10,session,'c'.repeat(64),0],[10,session,mediaId,1]])assert.throws(()=>api.media(...args));
 const first=api.media(10,session,mediaId,0);api.reply(requests[0].requestId,{bytes:new Uint8Array([1,2,3,4])});assert.deepEqual(new Uint8Array((await first).bytes),new Uint8Array([1,2,3,4]));assert.equal(api.reply('forged',{bytes:new Uint8Array(4)}),false);
 const incomplete=api.media(10,session,mediaId,0);api.reply(requests[1].requestId,{bytes:new Uint8Array(3)});await assert.rejects(incomplete,/incomplete/);setTime(4000);assert.throws(()=>api.media(10,session,mediaId,0),/current/);setTime(0);
 const closed=api.media(10,session,mediaId,0);api.detach(10);await assert.rejects(closed,/closed/);api.close();
});

test('changing the current native frame immediately cancels an old background transfer and releases its slot',async()=>{
 const{api}=bridge();api.publish(session,state());const transfer=api.media(10,session,mediaId,0);api.publish(session,{...state(2),blank:true});await assert.rejects(transfer,/changed/);assert.throws(()=>api.media(10,session,mediaId,0),/current/);api.close();
});
