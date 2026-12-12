import assert from 'node:assert/strict';
import {_electron} from './desktop-rehearsal.mjs';
import {mkdtemp,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {spawn} from 'node:child_process';
import {createInterface} from 'node:readline';
import {createPreparedService} from './service-flow-steps.mjs';
const executablePath=resolve('release/Lucent Worship Local-darwin-arm64/Lucent Worship Local.app/Contents/MacOS/Lucent Worship Local');
const profile=await mkdtemp(join(tmpdir(),'lucent-real-lan-')),results=[];
const pass=m=>{results.push(m);console.log('PASS',m);};let app,remote,reader,remoteVersion,remoteExit,remoteStderr='';
async function program(p,text){await p.waitForFunction(text=>document.querySelector('[aria-label="display program"]')?.innerText===text,text);}
async function stage(expected){let timer;try{const line=await Promise.race([reader.next(),new Promise((_,reject)=>timer=setTimeout(()=>reject(Error('Remote controller timed out at '+expected)),40000))]);if(line.done)throw Error('Remote controller ended: '+remoteStderr.slice(-3000));const item=JSON.parse(line.value);assert.equal(item.stage,expected);remoteVersion=item.browser;return item;}finally{clearTimeout(timer);}}
const next=()=>remote.stdin.write('continue\n');
try{
 app=await _electron.launch({executablePath,env:{...process.env,LUCENT_TEST_PROFILE:profile}});const page=await app.firstWindow();page.on('dialog',d=>d.accept());await page.getByText('Local library ready.',{exact:false}).waitFor();await createPreparedService(page,pass);
 await page.getByLabel('Device sync and display setup',{exact:true}).locator(':scope > summary').click();await page.getByRole('button',{name:'Use this computer as the local hub',exact:true}).click();await page.getByRole('button',{name:'Create display links',exact:true}).waitFor();const network=await page.evaluate(()=>window.lucentDesktop.networkStatus());const origin=process.env.LUCENT_LAN_ORIGIN||network.networks.find(item=>item.kind==='lan')?.url;assert.ok(origin&&!origin.includes('127.0.0.1'),'A physical LAN address is required');
 assert.equal(await page.getByLabel('Phone / iPad address',{exact:true}).inputValue(),network.networks[0].url+'/local-library');
 // Keep the default shareable LAN address; native screens must still use local transport.
 assert.equal(await page.getByLabel('display address',{exact:true}).inputValue(),network.networks[0].url);await page.getByRole('button',{name:'Create display links',exact:true}).click();const tvs=[];
 for(const name of ['Open display 1','Open display 2 (same as display 1)','Open display 3 (lyrics + chords)']){const opening=app.waitForEvent('window');await page.getByRole('button',{name,exact:true}).click();const tv=await opening;await tv.evaluate(()=>{Element.prototype.requestFullscreen=async()=>{};});await tv.getByLabel('display program',{exact:true}).waitFor();assert.equal(new URLSearchParams(new URL(tv.url()).hash.slice(1)).get('hub'),'http://127.0.0.1:47831');tvs.push(tv);}
 await page.getByRole('button',{name:'Pair another device',exact:true}).click();const code=await page.getByLabel('New device pairing code',{exact:true}).innerText();
 remote=spawn(process.env.LUCENT_DOCKER_CLI||'docker',['run','--rm','-i','--cap-drop','ALL','--security-opt','no-new-privileges:true','-v',(process.env.LUCENT_LINUX_CHECKOUT||process.cwd())+':/workspace:ro','lucent-lan-browser:test','node','scripts/lan-controller.mjs'],{stdio:['pipe','pipe','pipe']});remote.stderr.on('data',chunk=>remoteStderr+=chunk);remoteExit=new Promise((resolve,reject)=>{remote.once('error',reject);remote.once('exit',code=>code===0?resolve():reject(Error('Remote test failed: '+remoteStderr.slice(-2000))));});remoteExit.catch(()=>{});reader=createInterface({input:remote.stdout})[Symbol.asyncIterator]();remote.stdin.write(JSON.stringify({origin,code})+'\n');
 await stage('live');await program(tvs[0],'Synthetic welcome text');await program(tvs[1],'Synthetic welcome text');await program(tvs[2],'Synthetic welcome text');pass('Separate Linux browser pairs at actual Mac LAN IP, receives saved service and controls two matching native display windows plus independent display 3 at phone size');next();
 await stage('advanced');await program(tvs[0],'Synthetic closing text');await program(tvs[1],'Synthetic closing text');await program(tvs[2],'Synthetic closing text');pass('Tablet-sized controller advances main feed over LAN without changing display 3');next();
 await stage('disconnected');for(const tv of tvs)await program(tv,'');pass('Loss of remote controller connectivity expires both feeds to black');next();
 await stage('recovered');await program(tvs[0],'Synthetic closing text');await program(tvs[1],'Synthetic closing text');await program(tvs[2],'Synthetic closing text');pass('LAN reconnection and explicit restart restore independent outputs safely');next();
 await stage('reopened');for(const tv of tvs)await program(tv,'');pass('Remote browser refresh retains paired saved library and stops broadcast safely');next();const final=await stage('complete');assert.equal(final.externalRequests,0);assert.equal(final.browserErrors,0);pass('Real LAN rehearsal completes with no cloud requests or browser errors');
 remote.stdin.end();await remoteExit;
}finally{remote?.kill();await writeFile('evidence/lan-desktop-results.json',JSON.stringify({date:new Date().toISOString(),remoteBrowser:remoteVersion,results,scope:'Mac packaged host plus Chromium in a separate ARM64 Linux guest, using the Mac LAN IP. Phone/tablet sizes are emulated. One attached physical display, fullscreen bypassed. Physical iPhone/iPad/three displays still require rehearsal.'},null,2)+'\n');await app?.close();}
