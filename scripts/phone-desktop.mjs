/** Verified TLS/controller/output rehearsal from the extracted desktop beta. No user profile or receiver access. */
import assert from 'node:assert/strict';
import {chromium} from 'playwright';import {_electron} from './desktop-rehearsal.mjs';
import {mkdtemp,readFile,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve,dirname} from 'node:path';
import https from 'node:https';
import {createHash,X509Certificate} from 'node:crypto';
import {initialNativeDisplayLayout} from './test-display-setup.mjs';
const profile=await mkdtemp(join(tmpdir(),'lucent-phone-beta-'));
const platform=process.platform,arch=process.arch;
const packaged=platform==='darwin'?`release/Lucent Worship Local-darwin-${arch}/Lucent Worship Local.app/Contents/MacOS/Lucent Worship Local`:`release/Lucent Worship Local-${platform}-${arch}/Lucent Worship Local${platform==='win32'?'.exe':''}`;
const executablePath=resolve(process.env.LUCENT_EXECUTABLE||packaged);
const resources=platform==='darwin'?resolve(dirname(executablePath),'../Resources'):join(dirname(executablePath),'resources');
const appAsarSha256=createHash('sha256').update(await readFile(join(resources,'app.asar'))).digest('hex');
const {version}=JSON.parse(await readFile('distribution/version.json','utf8'));
const results=[],errors=[];let app,browser,heartbeat,complete=false;
const pass=message=>{results.push(message);console.log('PASS '+message);};
const launch=async()=>{
 app=await _electron.launch({executablePath,env:{...process.env,LUCENT_TEST_PROFILE:profile}});
 assert.equal(await app.evaluate(({app})=>app.getVersion()),version);
 const page=await app.firstWindow();page.setDefaultTimeout(20000);await page.getByRole('heading',{name:'Services',exact:true}).waitFor();await initialNativeDisplayLayout(page,3);return page;
};
try{
 let page=await launch();
 const host=await page.evaluate(async()=>{
  const desktop=window.lucentDesktop,setup=await desktop.enableHub({rememberPhoneAccess:false});
  const paired=await desktop.hubRequest(location.origin,'','pair',{code:setup.code,label:'Synthetic beta host'});
  if(paired.error)throw Error(paired.error);return {...setup,credential:paired.result.token};
 });
 const ca=new X509Certificate(Buffer.from(await(await fetch('http://127.0.0.1:47832/lucent-root.cer')).arrayBuffer())).toString();
 const request=(operation,args={},credential=host.credential,trust=ca)=>new Promise((resolve,reject)=>{
  const data=Buffer.from(JSON.stringify({operation,args:{...args,mediaProtocol:1}}));
  const req=https.request({hostname:'127.0.0.1',port:47833,path:'/api/hub/command',method:'POST',agent:false,ca:trust,rejectUnauthorized:true,headers:{'Content-Type':'application/json','Content-Length':data.length,Authorization:'Bearer '+credential}},res=>{
   const chunks=[];res.on('data',chunk=>chunks.push(chunk));res.on('end',()=>resolve({status:res.statusCode,body:JSON.parse(Buffer.concat(chunks))}));
  });req.setTimeout(8000,()=>req.destroy(Error('HTTPS test request timed out.')));req.on('error',reject);req.end(data);
 });
 const invoke=async(operation,args={},credential=host.credential)=>{const reply=await request(operation,args,credential);assert.equal(reply.status,200,reply.body.error);return reply.body.result;};
 assert.equal((await request('inventory')).status,200);await assert.rejects(request('inventory',{},host.credential,null),/self.signed|unable to verify/i);
 assert.ok(host.addresses.every(url=>url.startsWith('https:')));pass('Extracted app serves verified HTTPS and rejects an untrusted certificate chain');
 assert.equal((await fetch('http://127.0.0.1:47832/api/hub/command',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})).status,405);
 assert.equal((await fetch('http://127.0.0.1:47832/local-library')).status,426);pass('Plain HTTP setup cannot serve the operator library or accept control requests');
 const old=await invoke('pair',{code:(await invoke('pair.create')).code,label:'Synthetic old HTTP credential'});
 await app.evaluate(({app},identity)=>{
  const {DatabaseSync}=process.getBuiltinModule('node:sqlite'),path=process.getBuiltinModule('node:path');
  const db=new DatabaseSync(path.join(app.getPath('userData'),'hub/hub.sqlite'));db.prepare('UPDATE credentials SET generation=1 WHERE hash=?').run(identity);db.close();
 },createHash('sha256').update(old.token).digest('hex'));
 assert.equal((await request('inventory',{},old.token)).status,401);pass('HTTPS refuses legacy HTTP-era credentials while retaining the host pairing');
 const phone=await invoke('pair',{code:(await invoke('pair.create')).code,label:'Synthetic HTTPS phone'});
 assert.equal((await request('inventory',{},phone.token)).status,200);
 const keys=await invoke('viewers.create');assert.equal((await request('inventory',{},keys.audience)).status,403);pass('New HTTPS phone pairs successfully; read-only display keys cannot access the library');
 browser=await chromium.launch({headless:true,...(platform==='darwin'?{executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'}:{})});
 const outputs=[];
 for(const key of [keys.audience,keys.audience,keys.aux]){
  const context=await browser.newContext();const output=await context.newPage();output.on('pageerror',error=>errors.push(error.message));
  await output.goto('http://127.0.0.1:47831/local-display#'+new URLSearchParams({key,start:'1'}));await output.getByLabel('display program',{exact:true}).waitFor();outputs.push(output);
 }
 const runId='synthetic-phone-beta';await invoke('live.start',{runId},phone.token);let sequence=0,blank=false;
 const publish=()=>invoke('live.publish',{runId,sequence:++sequence,audience:{content:'Beta audience lyric',blank,style:{background_motion:'aurora'}},aux:{content:'[C] Beta musician chords',blank,style:{background_motion:'waves'}}},phone.token);
 await publish();heartbeat=setInterval(()=>{void publish().catch(()=>{});},1000);
 const program=(output,text)=>output.waitForFunction(text=>document.querySelector('[aria-label="display program"]')?.innerText===text,text);
 await program(outputs[0],'Beta audience lyric');await program(outputs[1],'Beta audience lyric');await program(outputs[2],'[C] Beta musician chords');pass('HTTPS controller drives two matching lyric tabs and one separate chord tab with local moving backgrounds');
 blank=true;await publish();for(const output of outputs)await program(output,'');blank=false;await publish();await program(outputs[2],'[C] Beta musician chords');pass('One shared blank/show affects all three read-only browser outputs');
 clearInterval(heartbeat);heartbeat=null;await invoke('live.stop',{runId},phone.token);
 await page.evaluate(({credential,id})=>window.lucentDesktop.deviceAccess('revoke',{credential,id}),{credential:host.credential,id:createHash('sha256').update(phone.token).digest('hex')});
 assert.equal((await request('inventory',{},phone.token)).status,401);pass('Host revocation immediately removes the paired phone’s control access');
 const held=https.request({hostname:'127.0.0.1',port:47833,path:'/api/hub/command',method:'POST',ca,rejectUnauthorized:true,agent:false,headers:{'Content-Type':'application/json','Content-Length':100}},res=>res.resume());held.on('error',()=>{});
 await new Promise((resolve,reject)=>{held.on('socket',socket=>{socket.once('secureConnect',resolve);socket.once('error',reject);});held.write('{');});
 const started=performance.now();await page.evaluate(()=>window.lucentDesktop.disableHub());assert.ok(performance.now()-started<2000);held.destroy();pass('Turning off phone access closes incomplete active TLS requests promptly');
 await browser.close();browser=null;await app.close();app=null;page=await launch();
 await page.evaluate(credential=>window.lucentDesktop.enableHub({rememberPhoneAccess:false,credential}),host.credential);
 const nextCA=new X509Certificate(Buffer.from(await(await fetch('http://127.0.0.1:47832/lucent-root.cer')).arrayBuffer())).toString();assert.equal(nextCA,ca);
 assert.equal((await request('inventory')).status,200);assert.equal((await request('inventory',{},phone.token)).status,401);assert.deepEqual(errors,[]);
 if(platform==='win32')assert.equal((await page.evaluate(()=>window.lucentDesktop.nativeAirPlay('status'))).supported,false);
 await page.evaluate(()=>window.lucentDesktop.disableHub());pass('Quit/relaunch retains the trust root and host pairing; revoked phones remain revoked');complete=true;
}finally{
 clearInterval(heartbeat);await browser?.close();await app?.close();
 await writeFile(`evidence/phone-desktop-${platform}-${arch}.json`,JSON.stringify({date:new Date().toISOString(),validationVersion:1,status:complete?'passed':'failed',appVersion:version,appAsarSha256,sourceCommit:process.env.GITHUB_SHA||null,results,errors,limits:['Disposable synthetic profile and automated Chromium receivers, not physical Chromecast playback.','No physical phone trust enrollment, venue firewall or Wi-Fi verification.']},null,2)+'\n');
}
