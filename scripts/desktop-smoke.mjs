import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdtemp,writeFile,mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve,join} from 'node:path';
const require=createRequire(import.meta.url);const {_electron}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const executablePath=resolve(process.env.LUCENT_EXECUTABLE||'release/Lucent Worship Local-darwin-arm64/Lucent Worship Local.app/Contents/MacOS/Lucent Worship Local');
const profile=await mkdtemp(join(tmpdir(),'lucent-desktop-smoke-'));
const results=[];const pass=m=>{results.push(m);console.log('PASS',m);};
let app;
async function launch(){app=await _electron.launch({executablePath,env:{...process.env,LUCENT_TEST_PROFILE:profile}});const page=await app.firstWindow();page.on('dialog',d=>d.accept());await page.getByRole('heading',{name:'Lucent local library',exact:true}).waitFor();return page;}
try {
  let page=await launch();assert.equal(new URL(page.url()).pathname,'/local-library');assert.equal(await page.evaluate(()=>typeof window.require),'undefined');
  pass('Packaged macOS arm64 app starts at local library with renderer Node access disabled');
  await page.getByRole('button',{name:'Songs',exact:true}).click();await page.getByLabel('Title',{exact:true}).fill('Synthetic desktop service');await page.getByLabel('Lyrics',{exact:true}).fill('Synthetic desktop opening');await page.getByRole('button',{name:'Save on this device',exact:true}).click();await page.getByText('Song saved on this device.',{exact:false}).waitFor();
  await app.close();page=await launch();await page.getByRole('button',{name:'Edit',exact:true}).click();assert.equal(await page.getByLabel('Title',{exact:true}).inputValue(),'Synthetic desktop service');pass('Packaged app quit and relaunch retain saved synthetic song in isolated desktop profile');
  await page.getByRole('button',{name:'Rehearse current draft',exact:true}).click();const popup=app.waitForEvent('window');await page.getByRole('button',{name:'Open audience window',exact:true}).click();const audience=await popup;
  await audience.getByText('Synthetic desktop opening',{exact:true}).waitFor();await page.getByText(/acknowledged a recent channel update/).waitFor();
  await page.getByRole('button',{name:'Blank',exact:true}).click();await audience.waitForFunction(()=>document.querySelector('main')?.innerText==='');await page.getByRole('button',{name:'Show slide',exact:true}).click();await audience.getByText('Synthetic desktop opening',{exact:true}).waitFor();
  pass('Packaged separate audience window receives lyrics and blank/show updates');
  await mkdir('evidence',{recursive:true});await page.screenshot({path:'evidence/desktop-operator.png'});await audience.screenshot({path:'evidence/desktop-audience.png'});
  await page.getByRole('button',{name:'Back to editing',exact:true}).click();await audience.waitForFunction(()=>document.querySelector('main')?.innerText==='');await audience.close();
  const downloads=app.evaluate(({session})=>new Promise(resolve=>session.defaultSession.once('will-download',(_event,item)=>{item.setSavePath(process.env.LUCENT_TEST_PROFILE+'/smoke-backup.json');item.once('done',(_event,state)=>resolve(state));})));
  await page.getByRole('button',{name:'Download document backup',exact:true}).click();await page.locator('[aria-label="Backup files"] a').click();assert.equal(await downloads,'completed');pass('Packaged app downloads its document backup');
} catch(error) {if(app)console.error(await (await app.firstWindow()).locator('body').innerText().catch(()=>''));throw error;}
finally {await writeFile('evidence/desktop-results.json',JSON.stringify({date:new Date().toISOString(),executablePath,profile,results},null,2));await app?.close();}
