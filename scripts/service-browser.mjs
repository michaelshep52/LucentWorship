import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {writeFile} from 'node:fs/promises';
import {startLocalServer} from '../desktop/server.cjs';
import {createPreparedService,editSaved,runPreparedService,serviceTitle} from './service-flow-steps.mjs';
const external=process.env.LUCENT_TEST_ORIGIN;
const server=external?null:await startLocalServer('dist',4193);
const origin=external || 'http://127.0.0.1:4193';
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
const context=await browser.newContext({acceptDownloads:true});const page=await context.newPage();page.on('dialog',d=>d.accept());page.on('pageerror',e=>console.error(e));
const results=[],requests=[];context.on('request',request=>{if(!request.url().startsWith(origin)&&!request.url().startsWith('blob:')&&!request.url().startsWith('data:'))requests.push(request.url());});const pass=m=>{results.push(m);console.log('PASS',m);};
const openAudience=async()=>{const pending=page.waitForEvent('popup');await page.getByRole('button',{name:'Open audience window',exact:true}).click();return pending;};
try{
 if(external){
   assert.equal((await context.request.get(origin+'/healthz')).status(),200);
   assert.equal((await context.request.get(origin+'/healthz',{headers:{Host:'unexpected.invalid'}})).status(),403);
   assert.equal((await context.request.post(origin+'/local-library')).status(),403);
   const root=await context.request.get(origin+'/',{maxRedirects:0});assert.equal(root.status(),302);assert.equal(root.headers().location,'/local-library');
   pass('Container serves local entry and health; unexpected hosts and write requests are refused');
 }
 await page.goto(origin+'/local-library');await page.getByText('Local library ready.',{exact:false}).waitFor();await createPreparedService(page,pass,openAudience);
 // A later source edit must not silently change the prepared snapshot.
 await runPreparedService(page,openAudience,pass,{expectedWelcome:'Synthetic welcome text',screenshotPrefix:'service-snapshot'});
 pass('Editing the source presentation leaves the saved setlist snapshot unchanged');
 await page.getByRole('button',{name:'Update selected item from library',exact:true}).click();assert.equal(await page.getByRole('button',{name:'Open presenter',exact:true}).isDisabled(),true);
 await page.getByRole('button',{name:'Save service on this device',exact:true}).click();await page.getByText('Service saved on this device.',{exact:true}).waitFor();
 // Real competing editor: stale live and stale save both refuse, recovery is explicit.
 const other=await context.newPage();other.on('dialog',d=>d.accept());await other.goto(origin+'/local-library');await other.getByRole('button',{name:'Services',exact:true}).click();await editSaved(other,'setlist',serviceTitle);
 await page.getByLabel('Operator notes (never sent to audience)',{exact:true}).fill('PRIVATE winner note');await page.getByRole('button',{name:'Save service on this device',exact:true}).click();await page.getByText('Service saved on this device.',{exact:true}).waitFor();
 await other.getByRole('button',{name:'Open presenter',exact:true}).click();await other.getByRole('alert').filter({hasText:'another window'}).waitFor();
 await other.getByLabel('Service title',{exact:true}).fill('Synthetic recovered service');await other.getByRole('button',{name:'Save service on this device',exact:true}).click();await other.getByRole('alert').filter({hasText:'This item changed'}).waitFor();
 assert.equal(await other.getByLabel('Service title',{exact:true}).inputValue(),'Synthetic recovered service');await other.getByRole('button',{name:'Save service as a new copy',exact:true}).click();await other.getByText('Service saved on this device.',{exact:true}).waitFor();await other.close();
 pass('Competing setlist editors reject stale live/save, retain the draft and save a recovery copy');
 const archived=await context.newPage();await archived.goto(origin+'/local-library');await archived.getByRole('button',{name:'Slide decks',exact:true}).click();
 await archived.locator('[aria-label="Local slide deck workspace"] aside > div').filter({has:archived.getByText('Synthetic welcome',{exact:true})}).getByRole('button',{name:'Archive slide deck',exact:true}).click();
 await archived.getByText('Document archived; it remains in backups.',{exact:true}).waitFor();await archived.getByRole('button',{name:'Songs',exact:true}).click();await archived.getByRole('button',{name:'Archive',exact:true}).click();await archived.getByText('Song moved to the recoverable archive.',{exact:true}).waitFor();await archived.close();
 await page.getByRole('button',{name:'Update selected item from library',exact:true}).click();await page.getByRole('alert').filter({hasText:'Source is unavailable'}).waitFor();assert.equal(await page.getByRole('button',{name:'Open presenter',exact:true}).isEnabled(),true);
 pass('Archived sources refuse refresh without losing the saved service snapshots');
 // All document kinds travel together in the real download and restore UI.
 await page.getByRole('button',{name:'Download document backup',exact:true}).click();const link=page.locator('[aria-label="Backup files"] a').first();await link.waitFor();
 const downloaded=page.waitForEvent('download');await link.click();const download=await downloaded;const{readFile}=await import('node:fs/promises');const text=await readFile(await download.path(),'utf8');const backup=JSON.parse(text);assert.equal(backup.records.filter(r=>r.collection==='setlists').length,2);
 const restoredContext=await browser.newContext();const restored=await restoredContext.newPage();await restored.goto(origin+'/local-library');await restored.getByText('Local library ready.',{exact:false}).waitFor();
 await restored.getByLabel('Inspect backup (select every part)',{exact:true}).setInputFiles({name:'synthetic-service.json',mimeType:'application/json',buffer:Buffer.from(text)});await restored.getByRole('button',{name:'Restore into empty library',exact:true}).click();await restored.getByText('Documents restored into the empty local library.',{exact:false}).waitFor();await restored.getByRole('button',{name:'Services',exact:true}).click();await editSaved(restored,'setlist',serviceTitle);assert.equal(await restored.locator('[aria-label="Service order"] li').count(),2);await restoredContext.close();
 pass('Real backup inspection/restore preserves songs, presentations, service snapshots and recovery copies');
 await page.getByRole('button',{name:'Prepare offline launch',exact:true}).click();await page.getByText(/Offline files verified/).waitFor({timeout:20000});
 if(server)await new Promise(r=>server.close(r));
 else if(process.env.LUCENT_DOCKER_CONTAINER){const{execFileSync}=await import('node:child_process');execFileSync(process.env.LUCENT_DOCKER_CLI || 'docker',['stop',process.env.LUCENT_DOCKER_CONTAINER],{stdio:'inherit'});}
 else if(process.env.LUCENT_STOP_SERVER){const{execFileSync}=await import('node:child_process');execFileSync(process.env.LUCENT_STOP_SERVER,[],{stdio:'inherit'});}
 else throw new Error('External-origin offline proof requires LUCENT_DOCKER_CONTAINER or LUCENT_STOP_SERVER to stop its actual server.');
 await page.reload();await page.getByRole('button',{name:'Services',exact:true}).click();await editSaved(page,'setlist',serviceTitle);await runPreparedService(page,openAudience,pass,{screenshotPrefix:external?'docker-service':'browser-service'});
 assert.deepEqual(requests,[]);pass('Prepare, server unavailable, refresh, saved setlist editing and full live service work without external requests');
}catch(error){console.error(await page.locator('body').innerText().catch(()=>''));throw error;}
finally{await writeFile(process.env.LUCENT_TEST_REPORT || (external?'evidence/docker-service-results.json':'evidence/service-browser-results.json'),JSON.stringify({date:new Date().toISOString(),browserVersion:browser.version(),origin,results},null,2));await browser.close();server?.close();}
