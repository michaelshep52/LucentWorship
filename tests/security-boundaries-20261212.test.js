import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {connect} from 'node:net';
import {normalizeHubURL} from '../src/lib/hub-client.js';
import {desktopFuseConfig} from '../scripts/desktop-fuses.mjs';
import {FuseV1Options} from '@electron/fuses';
const require=createRequire(import.meta.url),{createHub,hubHttpHandler}=require('../server/hub.cjs'),{hubOrigin}=require('../desktop/renderer-policy.cjs');

test('browser and native relays refuse unencrypted network addresses before transmitting credentials',()=>{
 for(const normalize of [normalizeHubURL,hubOrigin]){
  for(const url of ['http://192.168.1.8:8080','http://10.0.0.8:8080','http://lucent.local:8080','http://example.org','http://localhost.evil.invalid'])assert.throws(()=>normalize(url),/HTTPS/);
  for(const url of ['https://192.168.1.8:47833','http://localhost:8080','http://127.0.0.1:47831','http://[::1]:8080'])assert.equal(normalize(url),url);
  for(const url of ['https://user:pass@lucent.local','https://lucent.local/private','https://lucent.local/?token=secret','file:///private'])assert.throws(()=>normalize(url));
 }
});

function requestBoundary(options={}){
 let calls=0,reads=0,context;const handler=hubHttpHandler({command(_operation,_args,_token,value){calls++;context=value;return {ok:true};}},options);
 return {get calls(){return calls;},get reads(){return reads;},get context(){return context;},async send({peer='192.168.1.8',encrypted=false,headers={}}={}){
  const req={method:'POST',headers:{host:'192.168.1.2:47833','content-type':'application/json',...headers},socket:{remoteAddress:peer,encrypted},async *[Symbol.asyncIterator](){reads++;yield Buffer.from('{"operation":"info"}');}};
  const res={headers:{},setHeader(k,v){this.headers[k]=v;},writeHead(status,headers){this.status=status;Object.assign(this.headers,headers);return this;},end(body){this.body=JSON.parse(body);}};
  await handler(req,res,new URL('http://local/api/hub/command'));return res;
 }};
}
test('network APIs fail closed before reading a plaintext body; forwarded headers have no authority by default',async()=>{
 const b=requestBoundary();for(const headers of [{},{'x-forwarded-proto':'https'},{forwarded:'proto=https'},{origin:'https://192.168.1.2:47833'}])assert.equal((await b.send({headers})).status,426);
 assert.equal(b.calls,0);assert.equal(b.reads,0);assert.equal((await b.send({encrypted:true})).status,200);assert.equal(b.context.secure,true);assert.equal(b.context.minimumCredentialGeneration,2);
 assert.equal((await b.send({peer:'::ffff:127.0.0.1'})).status,200);
});
test('a deliberately configured HTTPS reverse proxy is pinned to its exact IP and rejects downgraded or ambiguous forwarding',async()=>{
 for(const trustedProxyPeers of [['*'],['192.168.1.0/24'],['proxy.local'],[''],null])assert.throws(()=>requestBoundary({trustedProxyPeers}),/explicit IP/);
 const b=requestBoundary({trustedProxyPeers:['192.168.1.9']});
 assert.equal((await b.send({headers:{'x-forwarded-proto':'https'}})).status,426);
 for(const proto of ['http','https,http','HTTPS',''])assert.equal((await b.send({peer:'192.168.1.9',headers:{'x-forwarded-proto':proto}})).status,426);
 assert.equal((await b.send({peer:'::ffff:192.168.1.9',headers:{'x-forwarded-proto':'https'}})).status,200);assert.equal(b.context.secure,true);
});
test('Docker loopback publication can cross its bridge without granting the LAN HTTP exemption',async()=>{
 const b=requestBoundary({loopbackProxy:true});
 assert.equal((await b.send({peer:'172.17.0.1',headers:{host:'127.0.0.1:8080'}})).status,200);
 for(const host of ['192.168.1.2:8080','localhost.evil.invalid:8080','user@localhost:8080'])assert.equal((await b.send({peer:'172.17.0.1',headers:{host}})).status,426);
 assert.equal(b.calls,1);
});

test('one display credential cannot overwrite another display status, and old acknowledgements never claim the latest cue',()=>{
 const directory=mkdtempSync(join(tmpdir(),'lucent-status-auth-')),hub=createHub({directory,setupCode:'synthetic'});
 try{
  const owner=hub.command('pair',{code:'synthetic'}).token,links=hub.command('viewers.create',{},owner);hub.command('live.start',{runId:'test'},owner);
  const publish=sequence=>hub.command('live.publish',{runId:'test',sequence,audience:{content:'Synthetic lyrics '+sequence,blank:false},aux:{content:'[C] Synthetic chords '+sequence,blank:false}},owner);publish(1);
  const first=hub.command('display.read',{viewerId:'shared-name'},links.audience),args={viewerId:'shared-name',ready:true,visible:true,epoch:first.epoch,runId:first.runId,sequence:1};
  hub.command('display.read',args,links.audience);hub.command('display.read',{...args,ready:false},links.aux);
  let viewers=hub.command('live.status',{},owner).viewers;assert.equal(viewers.length,2);assert.equal(viewers.find(v=>v.role==='audience').ready,true);assert.equal(viewers.find(v=>v.role==='aux').ready,false);assert.doesNotMatch(JSON.stringify(viewers),new RegExp(links.audience+'|'+links.aux));
  publish(2);viewers=hub.command('live.status',{},owner).viewers;assert.equal(viewers.find(v=>v.role==='audience').current,false);
  hub.command('display.read',{...args,sequence:2},links.audience);assert.equal(hub.command('live.status',{},owner).viewers.find(v=>v.role==='audience').current,true);
  hub.command('live.publish',{runId:'test',sequence:3,audience:{content:'Synthetic lyrics 2',blank:false},aux:{content:'[G] changed musician cue',blank:false}},owner);
  viewers=hub.command('live.status',{},owner).viewers;assert.equal(viewers.find(v=>v.role==='audience').current,true,'unchanged lyric heartbeat must not flicker unconfirmed');assert.equal(viewers.find(v=>v.role==='aux').current,false);
  hub.command('live.publish',{runId:'test',sequence:4,audience:{content:'Synthetic lyrics 2',blank:false,style:{media_time:1.5}},aux:{content:'[G] changed musician cue',blank:false}},owner);assert.equal(hub.command('live.status',{},owner).viewers.find(v=>v.role==='audience').current,true,'a progressing playback clock is still the same cue');
  hub.command('live.publish',{runId:'test',sequence:5,audience:{content:'Synthetic lyrics 2',blank:false,style:{cue_key:'new-cue',media_time:0}},aux:{content:'[G] changed musician cue',blank:false}},owner);assert.equal(hub.command('live.status',{},owner).viewers.find(v=>v.role==='audience').current,false);
  hub.command('viewers.revoke',{},owner);assert.throws(()=>hub.command('display.read',args,links.audience),/revoked/);
 }finally{hub.close();rmSync(directory,{recursive:true,force:true});}
});

test('packaged runtimes disable alternate code/Node entry points and require supported-platform archive validation',()=>{
 for(const platform of ['darwin','win32','linux']){
  const config=desktopFuseConfig(platform,'arm64');assert.equal(config.strictlyRequireAllFuses,true);
  for(const key of [FuseV1Options.RunAsNode,FuseV1Options.EnableNodeOptionsEnvironmentVariable,FuseV1Options.EnableNodeCliInspectArguments,FuseV1Options.GrantFileProtocolExtraPrivileges])assert.equal(config[key],false);
  assert.equal(config[FuseV1Options.OnlyLoadAppFromAsar],true);assert.equal(config[FuseV1Options.EnableEmbeddedAsarIntegrityValidation],platform!=='linux');assert.equal(config[FuseV1Options.WasmTrapHandlers],true);
 }
});

test('idle partial HTTP requests and unfinished TLS handshakes are closed without stalling healthy requests',{timeout:23000},async()=>{
 const {startLocalServer}=require('../desktop/server.cjs'),{ensurePhoneIdentity}=require('../desktop/secure-phone.cjs'),directory=mkdtempSync(join(tmpdir(),'lucent-idle-bound-')),servers=[],sockets=[];
 try{
  const plain=await startLocalServer(directory,0,{requestHandler:async(_req,res,url)=>{if(url.pathname!=='/long')return false;await new Promise(resolve=>setTimeout(resolve,16000));res.writeHead(200).end('long response retained');return true;}}),tls=await startLocalServer(directory,0,{tlsOptions:ensurePhoneIdentity(directory,[]).tlsOptions});servers.push(plain,tls);assert.equal(plain.timeout,15000);
  const idle=async(server,partial)=>{const socket=connect({host:'127.0.0.1',port:server.address().port});sockets.push(socket);await new Promise((resolve,reject)=>{socket.once('connect',resolve);socket.once('error',reject);});if(partial)socket.write('GET /healthz HTTP/1.1\r\nHost:');return new Promise(resolve=>socket.once('close',resolve));};
  const stalled=[idle(plain,true),idle(tls,false)],long=fetch('http://127.0.0.1:'+plain.address().port+'/long').then(res=>res.text());const response=await fetch('http://127.0.0.1:'+plain.address().port+'/healthz');assert.equal(await response.text(),'ok');await Promise.all(stalled);assert.equal(await long,'long response retained');
  assert.equal((await fetch('http://127.0.0.1:'+plain.address().port+'/healthz')).status,200);
 }finally{for(const socket of sockets)socket.destroy();await Promise.all(servers.map(server=>new Promise(resolve=>{server.closeAllConnections?.();server.close(resolve);})));rmSync(directory,{recursive:true,force:true});}
});
