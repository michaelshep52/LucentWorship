// Disposable Linux browser client. Pairing is delivered privately on stdin.
import assert from 'node:assert/strict';
import {createInterface} from 'node:readline';
import {chromium} from 'playwright';
import {editSaved,serviceTitle} from './service-flow-steps.mjs';
const input=createInterface({input:process.stdin})[Symbol.asyncIterator]();
const {origin,code}=JSON.parse((await input.next()).value);
const browser=await chromium.launch({executablePath:'/usr/bin/chromium-browser',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
const external=[],errors=[];context.on('request',r=>{if(!r.url().startsWith(origin)&&!r.url().startsWith('blob:')&&!r.url().startsWith('data:'))external.push(r.url());});
const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
async function stage(name){process.stdout.write(JSON.stringify({stage:name,browser:browser.version()})+'\n');const next=await input.next();if(next.done)throw Error('Test controller closed.');}
try{
 await page.goto(origin+'/local-library');await page.getByText('Local library ready.',{exact:false}).waitFor();assert.equal(await page.evaluate(()=>window.isSecureContext),false);assert.equal(await page.getByRole('button',{name:'Prepare offline launch',exact:true}).isDisabled(),true);await page.getByText('Local editing and saving do not need internet.',{exact:false}).waitFor();
 await page.getByLabel('Device sync and display setup',{exact:true}).locator(':scope > summary').click();await page.getByLabel('Pairing code',{exact:true}).fill(code);await page.getByRole('button',{name:'Pair this device',exact:true}).click();await page.getByRole('status').filter({hasText:'Saved documents checked with the hub'}).waitFor({timeout:20000});
 await page.getByRole('button',{name:'Services',exact:true}).click();await editSaved(page,'setlist',serviceTitle);await page.getByRole('button',{name:'Open presenter',exact:true}).click();await page.getByLabel('Three display controls',{exact:true}).waitFor();await page.getByRole('button',{name:'Go Live',exact:true}).click();await page.getByRole('button',{name:'Show slide',exact:true}).click();await stage('live');
 await page.setViewportSize({width:1024,height:1366});await page.getByRole('button',{name:'Next',exact:true}).click();await page.getByRole('button',{name:'Next',exact:true}).click();await stage('advanced');
 await context.setOffline(true);await page.getByRole('button',{name:'Go Live',exact:true}).waitFor();await stage('disconnected');
 await context.setOffline(false);await page.getByRole('button',{name:'Go Live',exact:true}).click();await page.getByRole('button',{name:'Show slide',exact:true}).click();await stage('recovered');
 await page.reload();await page.getByText('Local library ready.',{exact:false}).waitFor();await page.getByRole('button',{name:'Services',exact:true}).click();await editSaved(page,'setlist',serviceTitle);assert.equal(await page.locator('[aria-label="Service order"] li').count(),2);await stage('reopened');
 assert.deepEqual(external,[]);assert.deepEqual(errors,[]);process.stdout.write(JSON.stringify({stage:'complete',browser:browser.version(),externalRequests:external.length,browserErrors:errors.length})+'\n');
}finally{await browser.close();input.return?.();}
