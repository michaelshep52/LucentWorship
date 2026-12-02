import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import { startLocalServer } from '../desktop/server.cjs';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PLAYWRIGHT_PATH || 'playwright');
const server=await startLocalServer('dist',4179);
const origin='http://127.0.0.1:4179';
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
const context=await browser.newContext({acceptDownloads:true});
const results=[];
const pass=message=>{results.push(message);console.log('PASS',message);};
const remote=[]; context.on('request',r=>{if(!r.url().startsWith(origin) && !r.url().startsWith('blob:') && !r.url().startsWith('data:'))remote.push(r.url());});
const page=await context.newPage();
page.on('console',msg=>{if(msg.type()==='error')console.log('Browser console:',msg.text());});
page.on('dialog',d=>d.accept());
const setup=page.locator('[aria-label="Offline launch setup"]');
async function ready(){await setup.getByText(/Offline files verified/).waitFor({timeout:20000});}
async function openAudience(){const opened=page.waitForEvent('popup');await page.getByRole('button',{name:'Open audience window',exact:true}).click();return opened;}
async function audienceText(a,text){await a.waitForFunction(text=>document.querySelector('main')?.innerText===text,text);}
try {
  await page.goto(origin+'/local-library');
  await page.getByRole('button',{name:'Prepare offline launch',exact:true}).waitFor();
  await page.waitForFunction(()=>!document.querySelector('[aria-label="Offline launch setup"] button').disabled);
  await page.getByRole('button',{name:'Prepare offline launch',exact:true}).click();
  await page.waitForTimeout(2000);
  console.log('Preparation diagnostic:',await setup.innerText(),await page.evaluate(async()=>{const r=await navigator.serviceWorker.getRegistration('/');return {active:r?.active?.state,installing:r?.installing?.state,waiting:r?.waiting?.state};}));
  await ready(); pass('Preparation verifies active cache and readable IndexedDB');
  const manifest=await page.evaluate(()=>fetch('/manifest.json').then(r=>r.json()));
  assert.equal(manifest.start_url,'/local-library'); assert.equal(manifest.id,'/local-library');
  const entry=await context.newPage();await entry.goto(origin+manifest.start_url);await entry.getByRole('heading',{name:'Lucent local library',exact:true}).waitFor();await entry.close();
  pass('Manifest launch entry selects local route without cloud credentials');
  await page.getByRole('button',{name:'Songs',exact:true}).click();await page.getByLabel('Title',{exact:true}).fill('Synthetic rehearsal November');
  await page.getByLabel('Lyrics',{exact:true}).fill('Synthetic opening line');
  await page.getByRole('button',{name:'Add section',exact:true}).click();
  await page.getByLabel('Lyrics',{exact:true}).nth(1).fill('Synthetic upcoming line');
  await page.getByLabel('Lyrics + chords for display 3',{exact:true}).nth(0).fill('[C] Synthetic opening line');await page.getByLabel('Lyrics + chords for display 3',{exact:true}).nth(1).fill('[G] Synthetic upcoming line');await page.getByLabel('Rehearsal order',{exact:false}).fill('1,2,1');
  await page.getByRole('button',{name:'Save on this device',exact:true}).click();
  await page.getByText('Song saved on this device.',{exact:false}).waitFor();
  await page.reload();await page.getByRole('button',{name:'Songs',exact:true}).click();await page.getByRole('button',{name:'Edit',exact:true}).click();
  assert.equal(await page.getByLabel('Rehearsal order',{exact:false}).inputValue(),'1,2,1');
  pass('Active local editor saves and reopens synthetic lyrics and arrangement');
  const second=await context.newPage();second.on('dialog',d=>d.accept());await second.goto(origin+'/local-library');await second.getByRole('button',{name:'Songs',exact:true}).click();await second.getByRole('button',{name:'Edit',exact:true}).click();
  await page.getByLabel('Artist / writer').fill('Synthetic winner A');await page.getByRole('button',{name:'Save on this device',exact:true}).click();await page.getByText('Song saved on this device.',{exact:false}).waitFor();
  await second.getByLabel('Artist / writer').fill('Synthetic retained B');await second.getByRole('button',{name:'Save on this device',exact:true}).click();
  await second.getByRole('alert').filter({hasText:'This item changed'}).waitFor();assert.equal(await second.getByLabel('Artist / writer').inputValue(),'Synthetic retained B');
  await second.getByRole('button',{name:'Save draft as a new song',exact:true}).click();await second.getByText('Song saved on this device.',{exact:false}).waitFor();await second.close();
  pass('Two-tab stale save rejected; draft retained and recovered as new song');
  await page.getByRole('button',{name:'Rehearse current draft',exact:true}).click();
  // A window that opens but never loads the audience must time out.
  await page.evaluate(()=>{window.savedOpen=window.open;window.open=()=>({closed:false,opener:null});});
  await page.getByRole('button',{name:'Open audience window',exact:true}).click();await page.getByText(/Audience did not acknowledge/).waitFor({timeout:12000});
  pass('Audience first-ack timeout reports recovery action');
  await page.evaluate(()=>{window.open=window.savedOpen;});
  let audience=await openAudience();await audienceText(audience,'Synthetic opening line');await page.getByText(/acknowledged a recent channel update/).waitFor();
  assert.doesNotMatch(await audience.locator('body').innerText(),/upcoming|operator|Selected cue|Up next/i);
  await page.getByRole('button',{name:'Blank',exact:true}).click();await audienceText(audience,'');
  await page.getByRole('combobox',{name:'Jump to lyric page',exact:true}).selectOption('1');await audienceText(audience,'');
  await page.getByRole('combobox',{name:'Jump to lyric page',exact:true}).selectOption('0');
  await page.getByRole('button',{name:'Next',exact:true}).click();await audienceText(audience,'');
  assert.match(await page.locator('[aria-label="Operator-only lyric cues"]').innerText(),/Synthetic upcoming line/);
  await page.getByRole('button',{name:'Show slide',exact:true}).click();await audienceText(audience,'Synthetic upcoming line');
  pass('Audience updates; blanked navigation retains operator cues without leaking them');
  await audience.close();await page.getByText(/Audience window closed/).waitFor({timeout:7000});
  audience=await openAudience();await audienceText(audience,'Synthetic upcoming line');await audience.reload();await audienceText(audience,'Synthetic upcoming line');
  pass('Audience close, reopen and refresh recover current cue');
  await page.evaluate(()=>{window.originalPost=BroadcastChannel.prototype.postMessage;BroadcastChannel.prototype.postMessage=function(){throw new Error('Synthetic transport failure');};});
  await page.getByText(/Audience update failed/).waitFor();await page.waitForTimeout(1500);
  assert.match(await page.getByLabel('Main program monitor',{exact:true}).getByRole('status').innerText(),/Audience update failed/);
  await page.evaluate(()=>{BroadcastChannel.prototype.postMessage=window.originalPost;});
  await page.getByText(/acknowledged a recent channel update/).waitFor();
  pass('Thrown send failure remains visible until a newly sent update is acknowledged');
  // Transport interruption with a real audience: stop operator publications.
  await page.evaluate(()=>{window.originalPost=BroadcastChannel.prototype.postMessage;BroadcastChannel.prototype.postMessage=function(){};});
  await page.getByText(/No recent audience acknowledgment/).waitFor({timeout:12000});
  await audienceText(audience,'');
  await page.evaluate(()=>{BroadcastChannel.prototype.postMessage=window.originalPost;});
  await audienceText(audience,'Synthetic upcoming line');await page.getByText(/acknowledged a recent channel update/).waitFor();
  pass('Lost transport reports stale status, blanks audience and recovers by fresh handshake');
  await page.getByRole('button',{name:'Back to editing',exact:true}).click();await audienceText(audience,'');await audience.close();
  // Whole-cache eviction must clear readiness, then repair on the same registration.
  await page.evaluate(async()=>{for(const name of await caches.keys()) await caches.delete(name);});
  await setup.getByText(/Offline files are missing or damaged/).waitFor({timeout:12000});
  await page.getByRole('button',{name:'Prepare offline launch',exact:true}).click();await ready();
  pass('Cache eviction invalidates readiness; preparation repairs missing cache');
  // Missing/corrupt individual assets also fail readiness.
  await page.evaluate(async()=>{const c=await caches.open((await caches.keys())[0]);await c.put('/icon-192.png',new Response('damaged',{status:200}));});
  await setup.getByText(/Offline files are missing or damaged/).waitFor({timeout:12000});
  await page.getByRole('button',{name:'Prepare offline launch',exact:true}).click();await ready();pass('Corrupted cached asset detected and repaired with build integrity');
  await new Promise(r=>server.close(r));
  await page.reload();await ready();
  const reopened=await context.newPage();await reopened.goto(origin+'/local-library');await reopened.getByRole('heading',{name:'Lucent local library',exact:true}).waitFor();await reopened.close();
  await page.getByRole('button',{name:'Songs',exact:true}).click();await page.getByRole('button',{name:'Edit',exact:true}).first().click();await page.getByRole('button',{name:'Rehearse current draft',exact:true}).click();
  audience=await openAudience();await audienceText(audience,'Synthetic opening line');await page.getByRole('button',{name:'Next',exact:true}).click();await audienceText(audience,'Synthetic upcoming line');
  await page.screenshot({path:'evidence/browser-operator.png'});await audience.screenshot({path:'evidence/browser-audience.png'});
  await page.getByRole('button',{name:'Back to editing',exact:true}).click();await audience.close();
  pass('Server stopped: refresh, new-tab launch, saved song and separate audience rehearsal pass');
  await page.evaluate(()=>new Promise((resolve,reject)=>{const request=indexedDB.deleteDatabase('lucent-local-library-v1');request.onsuccess=()=>resolve();request.onerror=()=>reject(request.error);}));
  await setup.getByText(/If local data is missing, restore your document backup/).waitFor({timeout:12000});
  await page.reload();await setup.getByText(/0 saved documents readable/).waitFor();
  pass('Removed IndexedDB invalidates data check; reopening reports empty library and backup recovery');
  // Destroy cache while server is stopped: no false-ready and no claimed repair.
  await page.evaluate(async()=>{for(const name of await caches.keys())await caches.delete(name);});
  await setup.getByText(/Offline files are missing or damaged/).waitFor({timeout:12000});
  await page.getByRole('button',{name:'Prepare offline launch',exact:true}).click();
  await page.waitForFunction(()=>{const s=document.querySelector('[aria-label="Offline launch setup"]').innerText;return !s.includes('Preparing offline')&&!s.includes('Checking offline')&&!s.includes('Offline files verified');});
  const failed=await context.newPage();await failed.goto(origin+'/local-library');assert.match(await failed.locator('body').innerText(),/Offline app files are missing/);
  pass('Server stopped plus removed cache: recovery message, failed repair and explicit 503 on reopen');
  await new Promise(r=>server.listen(4179,'127.0.0.1',r));
  await failed.getByRole('link',{name:'Recover local launch',exact:true}).click();
  await failed.getByRole('heading',{name:'Lucent local library',exact:true}).waitFor();
  await failed.getByRole('button',{name:'Prepare offline launch',exact:true}).click();
  await failed.getByText(/Offline files verified/).waitFor({timeout:20000});await failed.close();
  pass('Missing entire shell recovers through the displayed link after local server restarts');
  assert.deepEqual(remote,[]);pass('Core browser rehearsal makes no external requests');
} catch(error) {
  console.error('Browser state:', await page.locator('body').innerText().catch(()=>''));
  throw error;
} finally {
  await mkdir('evidence',{recursive:true});await writeFile('evidence/browser-results.json',JSON.stringify({date:new Date().toISOString(),browserVersion:browser.version(),results},null,2));
  await browser.close();server.close();
}
