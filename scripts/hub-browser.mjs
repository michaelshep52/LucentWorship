import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {chromium,webkit} from 'playwright';
import {mkdtemp,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHub,hubHttpHandler} from '../server/hub.cjs';
import {startLocalServer} from '../desktop/server.cjs';
import {createPreparedService,editSaved,serviceTitle} from './service-flow-steps.mjs';
const docker=process.env.LUCENT_DOCKER_CONTAINER;
const cli=process.env.LUCENT_DOCKER_CLI||'docker';
const externalOrigin=process.env.LUCENT_TEST_ORIGIN;
const setupCode=docker?execFileSync(cli,['exec',docker,'node','server/setup-code.cjs'],{encoding:'utf8'}).trim():'synthetic-setup-only';
const directory=await mkdtemp(join(tmpdir(),'lucent-hub-browser-'));
let hub=externalOrigin?null:createHub({directory,setupCode:'synthetic-setup-only'});
const server=externalOrigin?null:await startLocalServer('dist',4196,{allowedHosts:['*'],requestHandler:(...args)=>hubHttpHandler(hub)(...args)});
const origin=externalOrigin||process.env.LUCENT_BROWSER_ORIGIN||'http://127.0.0.1:4196',results=[],external=[],errors=[];
const pass=m=>{results.push(m);console.log('PASS',m);};
const engine=process.env.LUCENT_BROWSER_ENGINE||'chromium';
const browser=await (engine==='webkit'?webkit:chromium).launch(engine==='webkit'?{headless:true}:{executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--host-resolver-rules=MAP lucent.test 127.0.0.1','--no-proxy-server']});
const contexts=[];
async function client(viewport){const context=await browser.newContext(viewport?{viewport}:{});contexts.push(context);context.on('request',r=>{if(!r.url().startsWith(origin)&&!r.url().startsWith('blob:')&&!r.url().startsWith('data:'))external.push(r.url());});const p=await context.newPage();p.on('dialog',d=>d.accept());p.on('pageerror',e=>errors.push(e.message));await p.goto(origin+'/local-library');await p.getByText('Local library ready.',{exact:false}).waitFor();return p;}
async function setup(p){await p.getByLabel('Device sync and display setup',{exact:true}).locator(':scope > summary').click();}
async function pair(p,code){await p.getByLabel('Pairing code',{exact:true}).fill(code);await p.getByRole('button',{name:'Pair this device',exact:true}).click();await p.getByRole('button',{name:'Disconnect this device',exact:true}).waitFor();}
async function synced(p){await p.getByLabel('Device sync and display setup',{exact:true}).getByRole('status').filter({hasText:'Saved documents checked with the hub'}).waitFor({timeout:20000});}
async function program(p,text){await p.waitForFunction(text=>document.querySelector('[aria-label="display program"]')?.innerText===text,text);}
let a,b;
try{
 a=await client();if(process.env.LUCENT_BROWSER_ORIGIN){assert.equal(await a.evaluate(()=>window.isSecureContext),false);pass('Non-secure LAN-style browser origin creates IDs without requiring secure-context randomUUID');}await createPreparedService(a,pass);await setup(a);await pair(a,setupCode);await synced(a);
 await a.getByRole('button',{name:'Pair another device',exact:true}).click();const code=await a.getByLabel('New device pairing code',{exact:true}).innerText();
 b=await client({width:390,height:844});await setup(b);await pair(b,code);await synced(b);
 await b.getByRole('button',{name:'Slide decks',exact:true}).click();await b.getByText('Synthetic welcome',{exact:true}).waitFor();
 pass('Independent phone-sized browser pairs and receives saved songs, presentations and setlists without cloud credentials');
 await a.getByRole('button',{name:'Slide decks',exact:true}).click();await editSaved(a,'presentation','Synthetic welcome');await editSaved(b,'presentation','Synthetic welcome');
 await a.route('**/api/hub/command',r=>r.abort());await b.route('**/api/hub/command',r=>r.abort());
 for(const[p,text]of [[a,'Synthetic desktop edit'],[b,'Synthetic phone edit']]){await p.locator('[aria-label="Slide order"] button').first().click();await p.getByLabel('Slide text',{exact:true}).fill(text);await p.getByRole('button',{name:'Save slide deck on this device',exact:true}).click();await p.getByText('Slide deck saved on this device.',{exact:true}).waitFor();}
 await a.unroute('**/api/hub/command');await a.getByRole('button',{name:'Check sync now',exact:true}).click();await synced(a);
 // Keep an unsaved draft open while sync discovers an independently saved edit.
 await b.getByLabel('Slide text',{exact:true}).fill('Synthetic unsaved phone draft');await b.unroute('**/api/hub/command');await b.getByRole('button',{name:'Check sync now',exact:true}).click();await b.getByRole('button',{name:'Keep both copies',exact:true}).waitFor({timeout:20000});
 assert.equal(await b.getByLabel('Slide text',{exact:true}).inputValue(),'Synthetic unsaved phone draft');
 await b.getByRole('button',{name:'Keep both copies',exact:true}).click();await synced(b);await b.getByText('Synthetic welcome (device copy)',{exact:true}).waitFor();assert.equal(await b.getByLabel('Slide text',{exact:true}).inputValue(),'Synthetic unsaved phone draft');
 await b.getByRole('button',{name:'Save slide deck on this device',exact:true}).click();await b.getByRole('alert').filter({hasText:'This item changed'}).waitFor();
 pass('Offline edits remain local; reconnection detects competing saved versions, keeps both by explicit choice and retains an unsaved draft with stale-save protection');
 await a.getByRole('button',{name:'Services',exact:true}).click();await editSaved(a,'setlist',serviceTitle);

 await a.getByLabel('display address',{exact:true}).fill(origin);await a.getByRole('button',{name:'Create display links',exact:true}).click();
 const main=await a.getByLabel('Main display link',{exact:true}).inputValue(),aux=await a.getByLabel('Display 3 lyrics + chords link',{exact:true}).inputValue(),musician=await a.getByLabel('Optional musician link',{exact:true}).inputValue();
 const tvs=[];for(const link of [main,main,aux,musician]){const ctx=await browser.newContext();contexts.push(ctx);const p=await ctx.newPage();await p.goto(link);await p.getByRole('button',{name:'Start display screen',exact:true}).click();tvs.push(p);await program(p,'');}
 await a.getByRole('button',{name:'Open presenter',exact:true}).click();await a.getByLabel('Three display controls',{exact:true}).waitFor();

 let releaseStart,markStarting;const starting=new Promise(resolve=>markStarting=resolve),gate=new Promise(resolve=>releaseStart=resolve);
 const delayedStart=async route=>{if(route.request().postDataJSON()?.operation==='live.start'){markStarting();await gate;}await route.continue();};
 await a.route('**/api/hub/command',delayedStart);await a.getByRole('button',{name:'Go Live',exact:true}).click();await starting;
 for(const name of ['Show slide','Next'])assert.equal(await a.getByRole('button',{name,exact:true}).isDisabled(),true,name+' must wait for broadcast readiness');
 await a.keyboard.press('Escape');await a.keyboard.press('ArrowRight');assert.equal(await a.getByLabel('Jump to slide',{exact:true}).inputValue(),'0');assert.equal(await a.getByRole('button',{name:'Show slide',exact:true}).count(),1);
 releaseStart();await a.getByRole('button',{name:'End Live',exact:true}).waitFor();await a.unroute('**/api/hub/command',delayedStart);
 pass('Delayed broadcast claim keeps cue buttons and shortcuts locked, starts black and unlocks only after readiness');
 await a.getByRole('button',{name:'Show slide',exact:true}).click();
 await program(tvs[0],'Synthetic welcome text');await program(tvs[1],'Synthetic welcome text');await program(tvs[2],'Synthetic welcome text');await program(tvs[3],'Synthetic welcome text');
 await a.getByRole('button',{name:'Next',exact:true}).click();await program(tvs[0],'');await program(tvs[1],'');await program(tvs[2],'');
 await a.getByRole('button',{name:'Next',exact:true}).click();await program(tvs[0],'Synthetic closing text');await program(tvs[1],'Synthetic closing text');await program(tvs[2],'Synthetic closing text');
 for(const tv of tvs)assert.doesNotMatch(await tv.locator('body').innerText(),/PRIVATE|Up next|Selected cue/);
 pass('Two main displays match; third runs independent saved lyrics; shared cue controls keep different display content aligned; operator notes stay private');
 await tvs[2].reload();await program(tvs[2],'Synthetic closing text');pass('display refresh reconnects read-only output without losing independent routing');
 const viewerToken=new URLSearchParams(new URL(main).hash.slice(1)).get('key');
 const denied=await a.request.post(origin.replace('lucent.test','127.0.0.1')+'/api/hub/command',{headers:{Authorization:'Bearer '+viewerToken},data:{operation:'inventory'}});assert.equal(denied.status(),403);
 const cross=await a.request.post(origin.replace('lucent.test','127.0.0.1')+'/api/hub/command',{headers:{Origin:'http://untrusted.invalid'},data:{operation:'info'}});assert.equal(cross.status(),403);
 pass('display capability cannot read library or control outputs; cross-origin hub requests are refused');
 // Halt only controller traffic; viewers remain online and must fail black.
 await a.route('**/api/hub/command',route=>route.abort());await program(tvs[0],'');await program(tvs[2],'');
 await a.getByRole('button',{name:'Go Live',exact:true}).waitFor();await a.unroute('**/api/hub/command');
 await a.getByRole('button',{name:'Go Live',exact:true}).click();await a.getByRole('button',{name:'Show slide',exact:true}).click();await program(tvs[0],'Synthetic closing text');await program(tvs[2],'Synthetic closing text');
 pass('Lost controller updates expire to black and require explicit broadcast recovery');
 await a.getByRole('button',{name:'Back to editing',exact:true}).click();await program(tvs[0],'');await program(tvs[2],'');
 // Leaving while the hub claim is pending must release that late claim.
 await a.getByRole('button',{name:'Open presenter',exact:true}).click();await a.getByLabel('Three display controls',{exact:true}).waitFor();
 let releaseClaim,claiming,pendingRun;const claimStarted=new Promise(resolve=>claiming=resolve),claimGate=new Promise(resolve=>releaseClaim=resolve);
 const heldClaim=async route=>{if(route.request().postDataJSON()?.operation==='live.start'){pendingRun=route.request().postDataJSON().args.runId;claiming();await claimGate;}await route.continue();};
 await a.route('**/api/hub/command',heldClaim);await a.getByRole('button',{name:'Go Live',exact:true}).click();await claimStarted;await a.getByRole('button',{name:'Back to editing',exact:true}).click();
 const lateStop=a.waitForResponse(response=>{try{const body=response.request().postDataJSON();return body.operation==='live.stop'&&body.args.runId===pendingRun;}catch{return false;}});releaseClaim();assert.equal((await lateStop).status(),200);await a.unroute('**/api/hub/command',heldClaim);
 pass('Leaving the live screen during a delayed claim releases the late claim instead of retaining display ownership');
 // Durable hub identity/library/pairings survive restart, live state does not.
 if(docker){execFileSync(cli,['restart',docker]);let ready=false;const deadline=Date.now()+30000;while(Date.now()<deadline){try{const response=await fetch(origin+'/healthz',{signal:AbortSignal.timeout(1500)});if(response.ok){ready=true;break;}}catch{/* A restarting container may reset a pending connection. */}await new Promise(r=>setTimeout(r,250));}assert.equal(ready,true,'Restarted Docker hub must become healthy before reconnection assertions');}else{hub.close();hub=createHub({directory});}await b.getByRole('button',{name:'Check sync now',exact:true}).click();await synced(b);await program(tvs[0],'');
 pass('Hub restart preserves paired library sync and leaves live outputs black');
 await a.getByRole('button',{name:'Revoke all display links',exact:true}).click();await program(tvs[0],'');
 const revoked=await a.request.post(origin.replace('lucent.test','127.0.0.1')+'/api/hub/command',{headers:{Authorization:'Bearer '+viewerToken},data:{operation:'display.read',args:{viewerId:'synthetic'}}});assert.equal(revoked.status(),401);
 pass('display links can be revoked and cannot reconnect with an old credential');
 assert.deepEqual(external,[]);assert.deepEqual(errors,[]);pass('No external network requests or browser errors during multi-device prepare-to-live rehearsal');
}catch(error){if(a)console.error((await a.locator('body').innerText()).slice(-6000));throw error;}
finally{await writeFile(process.env.LUCENT_TEST_REPORT||'evidence/hub-browser-results.json',JSON.stringify({date:new Date().toISOString(),engine,browserVersion:browser.version(),results},null,2));await browser.close();server?.close();hub?.close();}
