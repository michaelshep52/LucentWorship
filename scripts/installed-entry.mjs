import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdtemp,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {startLocalServer} from '../desktop/server.cjs';
const require=createRequire(import.meta.url);const{chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const server=await startLocalServer('dist',4190),origin='http://127.0.0.1:4190',manifestId=origin+'/local-library';
const profile=await mkdtemp(join(tmpdir(),'lucent-pwa-test-'));
const context=await chromium.launchPersistentContext(profile,{executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:false});
const cdp=await context.browser().newBrowserCDPSession();let installed=false;const results=[];
try {
  const page=await context.newPage();await page.goto(manifestId);await page.getByText('Local library ready.',{exact:false}).waitFor();
  await page.getByRole('button',{name:'Prepare offline launch',exact:true}).click();await page.getByText(/Offline files verified/).waitFor({timeout:20000});
  await page.getByRole('button',{name:'Songs',exact:true}).click();await page.getByLabel('Title',{exact:true}).fill('Synthetic installed entry');await page.getByLabel('Lyrics',{exact:true}).fill('Synthetic installed lyric');await page.getByRole('button',{name:'Save on this device',exact:true}).click();await page.getByText('Song saved on this device.',{exact:false}).waitFor();
  await cdp.send('PWA.install',{manifestId,installUrlOrBundleUrl:manifestId});installed=true;
  await cdp.send('PWA.changeAppUserSettings',{manifestId,displayMode:'standalone'});
  await page.close();await new Promise(r=>server.close(r));
  const opened=context.waitForEvent('page');await cdp.send('PWA.launch',{manifestId});const launched=await opened;
  await launched.getByRole('heading',{name:'Lucent local library',exact:true}).waitFor();assert.equal(new URL(launched.url()).pathname,'/local-library');
  await launched.getByRole('button',{name:'Edit',exact:true}).click();assert.equal(await launched.getByLabel('Title',{exact:true}).inputValue(),'Synthetic installed entry');
  assert.equal(await launched.evaluate(()=>matchMedia('(display-mode: standalone)').matches),true);
  await launched.reload();await launched.getByRole('button',{name:'Edit',exact:true}).waitFor();
  results.push('Chrome installed app launched standalone at /local-library with server stopped; saved song and refresh passed. Launch used Chrome PWA protocol, not a physical OS icon click.');
  console.log('PASS',results[0]);await launched.screenshot({path:'evidence/installed-entry.png'});
} catch(error){results.push('FAILED: '+error.message);throw error;}
finally {if(installed)await cdp.send('PWA.uninstall',{manifestId}).catch(()=>{});await writeFile('evidence/installed-entry-results.json',JSON.stringify({date:new Date().toISOString(),browserVersion:context.browser().version(),profile,results},null,2));await context.close();server.close();}
