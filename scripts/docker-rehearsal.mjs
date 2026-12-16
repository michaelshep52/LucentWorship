/** Disposable CI volume only. Keep pairing credentials out of logs/artifacts. */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFile,writeFile,rm,mkdir} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';

if(process.env.CI!=='true')throw Error('This rehearsal is restricted to a disposable CI Docker volume.');
const mode=process.argv[2];
if(!['prepare','verify'].includes(mode))throw Error('Choose prepare or verify.');
const origin='http://127.0.0.1:8080',stateFile=join(tmpdir(),'lucent-docker-rehearsal.json');
const compose=['compose','-p','lucent','-f','compose.yaml'];
const bytes=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jZusAAAAASUVORK5CYII=','base64');
const reference={id:createHash('sha256').update(bytes).digest('hex'),type:'image/png',kind:'image',size:bytes.length,name:'Synthetic pixel.png'};
const document={id:'download-rehearsal-service',title:'Synthetic Docker service',items:[{id:'original-song',title:'Original rehearsal song',slides:[{id:'original-cue',type:'text',content:'Original synthetic lyric',musician_text:'[C] Original synthetic lyric',style:{background_media:reference}}]}]};
async function request(operation,args={},credential=''){
 const response=await fetch(origin+'/api/hub/command',{method:'POST',headers:{'Content-Type':'application/json',Origin:origin,...(credential?{Authorization:'Bearer '+credential}:{})},body:JSON.stringify({operation,args}),signal:AbortSignal.timeout(10000)});
 const body=await response.json();
 // Report status/operation, never a body containing a pairing token.
 assert.equal(response.status,200,operation+' returned '+response.status);
 return body.result;
}
if(mode==='prepare'){
 const info=await request('info');
 const code=execFileSync('docker',[...compose,'exec','-T','lucent','node','server/setup-code.cjs'],{cwd:resolve('release/Lucent-Docker'),encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
 const paired=await request('pair',{code,label:'Synthetic release rehearsal'});
 const credential=paired.token;
 assert.equal((await request('inventory',{},credential)).records.length,0,'Use a fresh CI volume.');
 assert.equal((await request('media.put',{reference,offset:0,data:bytes.toString('base64')},credential)).complete,true);
 const saved=await request('document.put',{collection:'setlists',id:document.id,document,expectedVersion:0,deleted:false,mediaProtocol:1},credential);
 assert.equal(saved.version,1);
 await request('display.setup.set',{count:3,expectedRevision:0},credential);
 await writeFile(stateFile,JSON.stringify({credential,hubId:info.hubId}),{mode:0o600,flag:'wx'});
 console.log('PASS Bundled Docker launcher accepts authenticated local save, background upload and display settings.');
}else{
 const {credential,hubId}=JSON.parse(await readFile(stateFile,'utf8'));
 try{
  assert.equal((await request('info')).hubId,hubId);
  const saved=await request('document.get',{collection:'setlists',id:document.id},credential);
  assert.deepEqual(saved.document,document);assert.equal(saved.version,1);
  assert.deepEqual(await request('display.setup.get',{},credential),{count:3,revision:1});
  assert.deepEqual(await request('media.stat',{id:reference.id},credential),reference);
  assert.deepEqual(Buffer.from((await request('media.get',{id:reference.id,offset:0},credential)).data,'base64'),bytes);
  const conflict=await fetch(origin+'/api/hub/command',{method:'POST',headers:{'Content-Type':'application/json',Origin:origin,Authorization:'Bearer '+credential},body:JSON.stringify({operation:'document.put',args:{collection:'setlists',id:document.id,document:{...document,title:'Stale overwrite'},expectedVersion:0,deleted:false,mediaProtocol:1}}),signal:AbortSignal.timeout(10000)});
  assert.equal(conflict.status,409);
  assert.deepEqual((await request('document.get',{collection:'setlists',id:document.id},credential)).document,document);
  await mkdir('evidence',{recursive:true});
  await writeFile('evidence/docker-download.json',JSON.stringify({status:'passed',sourceCommit:process.env.GITHUB_SHA||null,checks:['Actual bundled loopback launcher and health readiness.','Authenticated service, media bytes, pairing and three-display setting survive stop/start.','Stale save returns 409 without overwriting the retained service.'],limits:['Linux launcher on GitHub runner; Windows .cmd requires its own manual check.','Loopback control only; remote HTTPS and physical display/casting are separate checks.']},null,2)+'\n');
  console.log('PASS Docker restart preserves the service, exact background bytes, pairing and display setup; stale overwrite is refused.');
 }finally{await rm(stateFile,{force:true});}
}
