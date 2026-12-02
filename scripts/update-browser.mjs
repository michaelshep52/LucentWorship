import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import {mkdtemp,cp,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {startLocalServer} from '../desktop/server.cjs';
const require=createRequire(import.meta.url);const{chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const baselineSource=execFileSync('git',['show','b804213:scripts/local-shell-plugin.js'],{encoding:'utf8'});
const {localShellWorker}=await import('data:text/javascript;base64,'+Buffer.from(baselineSource).toString('base64'));
const root=await mkdtemp(join(tmpdir(),'lucent-upgrade-'));await cp('dist',root,{recursive:true});
const newWorker=await readFile(root+'/lucent-local-sw.js','utf8');const paths=JSON.parse(newWorker.match(/const PATHS = (.*);/)[1]);
await writeFile(root+'/lucent-local-sw.js',localShellWorker(paths,'baseline-upgrade-test'));
const server=await startLocalServer(root,4192);const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});const context=await browser.newContext();const results=[];
try {
  let page=await context.newPage();await page.goto('http://127.0.0.1:4192/local-library');
  await page.evaluate(async()=>{await navigator.serviceWorker.register('/lucent-local-sw.js');await navigator.serviceWorker.ready;});
  await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));
  await writeFile(root+'/lucent-local-sw.js',newWorker);
  // Explicit update verifies this transition even on browsers throttling register checks.
  await page.evaluate(async()=>{const r=await navigator.serviceWorker.getRegistration('/');await r.update();});
  await page.getByText(/Offline update is waiting/).waitFor({timeout:20000});
  assert.equal(await page.evaluate(async()=>Boolean((await navigator.serviceWorker.getRegistration('/')).waiting)),true);
  results.push('Old worker upgrade stays waiting during existing session; UI instructs finish rehearsal and close windows.');
  await page.close();page=await context.newPage();await page.goto('http://127.0.0.1:4192/local-library');await page.getByText(/Offline files verified/).waitFor({timeout:20000});
  results.push('Closing old client activates new worker; reopening verifies complete files and readable local data.');
  for(const result of results)console.log('PASS',result);
}finally{await writeFile('evidence/update-browser-results.json',JSON.stringify({date:new Date().toISOString(),browserVersion:browser.version(),results},null,2));await browser.close();server.close();}
