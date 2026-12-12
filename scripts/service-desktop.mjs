import assert from 'node:assert/strict';
import {_electron} from './desktop-rehearsal.mjs';
import {mkdtemp,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {createPreparedService,editSaved,runPreparedService,serviceTitle} from './service-flow-steps.mjs';
const executablePath=resolve(process.env.LUCENT_EXECUTABLE || 'release/Lucent Worship Local-darwin-arm64/Lucent Worship Local.app/Contents/MacOS/Lucent Worship Local');
const profile=await mkdtemp(join(tmpdir(),'lucent-service-desktop-'));let app,page;
const results=[],remote=[];const pass=m=>{results.push(m);console.log('PASS',m);};
async function launch(){app=await _electron.launch({executablePath,env:{...process.env,LUCENT_TEST_PROFILE:profile}});app.context().on('request',r=>{if(!r.url().startsWith('http://127.0.0.1:47831/')&&!r.url().startsWith('blob:')&&!r.url().startsWith('data:'))remote.push(r.url());});page=await app.firstWindow();page.on('dialog',d=>d.accept());await page.getByText('Local library ready.',{exact:false}).waitFor();}
const openAudience=async()=>{const pending=app.waitForEvent('window');await page.getByRole('button',{name:'Open audience window',exact:true}).click();return pending;};
try{
 await launch();await createPreparedService(page,pass,openAudience);await runPreparedService(page,openAudience,pass,{expectedWelcome:'Synthetic welcome text',screenshotPrefix:'desktop-snapshot'});
 await page.getByRole('button',{name:'Update selected item from library',exact:true}).click();await page.getByRole('button',{name:'Save service on this device',exact:true}).click();await page.getByText('Service saved on this device.',{exact:true}).waitFor();
 await app.close();app=null;await launch();await page.getByRole('button',{name:'Services',exact:true}).click();await editSaved(page,'setlist',serviceTitle);await runPreparedService(page,openAudience,pass,{screenshotPrefix:'desktop-service'});
 pass('Packaged macOS app quit/relaunch preserves presentation edits, explicit snapshot updates and the entire saved service');
 const download=app.evaluate(({session})=>new Promise(resolve=>session.defaultSession.once('will-download',(_event,item)=>{item.setSavePath(process.env.LUCENT_TEST_PROFILE+'/service-backup.json');item.once('done',(_event,state)=>resolve(state));})));
 await page.getByRole('button',{name:'Download document backup',exact:true}).click();await page.locator('[aria-label="Backup files"] a').click();assert.equal(await download,'completed');
 const{readFile}=await import('node:fs/promises');const backup=JSON.parse(await readFile(profile+'/service-backup.json','utf8'));assert.deepEqual([...new Set(backup.records.map(r=>r.collection))].sort(),['presentations','setlists','songs']);
 await page.evaluate(()=>{const link=document.createElement('a');link.href='/local-library?recover=1';link.id='test-recovery-entry';link.textContent='Synthetic recovery entry';document.body.append(link);});
 await page.locator('#test-recovery-entry').click();await page.waitForURL('**/local-library?recover=1');await page.getByText('Local library ready.',{exact:false}).waitFor();
 await page.getByRole('button',{name:'Services',exact:true}).click();await editSaved(page,'setlist',serviceTitle);
 pass('Packaged recovery entry is allowed and preserves the saved service');
 assert.deepEqual(remote,[]);pass('Packaged backup includes all service documents and the full flow makes no external requests');
}catch(error){if(page)console.error(await page.locator('body').innerText().catch(()=>''));throw error;}
finally{await writeFile('evidence/service-desktop-results.json',JSON.stringify({date:new Date().toISOString(),executablePath,profile,results},null,2));await app?.close();}
