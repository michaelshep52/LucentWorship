import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { writeFile } from 'node:fs/promises';
import { startLocalServer } from '../desktop/server.cjs';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PLAYWRIGHT_PATH || 'playwright');
const server=await startLocalServer('dist',4180);
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
const context=await browser.newContext();const page=await context.newPage();const results=[];
const pass=message=>{results.push(message);console.log('PASS',message);};
const origin='http://127.0.0.1:4180';
try {
  await page.goto(origin+'/local-library');await page.getByText('Local library ready.',{exact:false}).waitFor();
  await page.evaluate(async()=>{
    const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('lucent-local-library-v1');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
    await new Promise((resolve,reject)=>{const tx=db.transaction('documents','readwrite'),s=tx.objectStore('documents');
      for(let i=0;i<9;i++)s.put({key:'songs:synthetic-'+i,collection:'songs',id:'synthetic-'+i,revision:i+1,deleted:i===8,updatedAt:'2026-11-29T12:00:00.000Z',document:{id:'synthetic-'+i,title:'Synthetic size boundary '+i,artist:'Synthetic',sections:[{lyrics:'Synthetic lyric '+i}],custom:'é'.repeat(1024*1024-1024)}});
      tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
    }); db.close();
  });
  await page.getByRole('button',{name:'Refresh library',exact:true}).click();await page.getByText('9 of 9 songs shown',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Download document backup',exact:true}).click();
  await page.getByRole('heading',{name:'Save every backup file',exact:true}).waitFor();
  const links=page.locator('[aria-label="Backup files"] a');assert.equal(await links.count(),2);
  const files=[];
  for(let i=0;i<await links.count();i++) {
    const link=links.nth(i);const downloadEvent=page.waitForEvent('download');await link.click();const download=await downloadEvent;
    const path=await download.path();const {readFile}=await import('node:fs/promises');const buffer=await readFile(path);assert.ok(buffer.byteLength<=16*1024*1024);
    files.push({name:download.suggestedFilename(),mimeType:'application/json',buffer});
  }
  assert.ok(files.reduce((n,f)=>n+f.buffer.length,0)>16*1024*1024);pass('Actual UI downloads complete >16 MiB synthetic library as two bounded files');
  const restoredContext=await browser.newContext();const restored=await restoredContext.newPage();await restored.goto(origin+'/local-library');await restored.getByText('Local library ready.',{exact:false}).waitFor();
  const input=restored.getByLabel('Inspect backup (select every part)',{exact:true});await input.setInputFiles(files.slice(0,1));await restored.getByRole('alert').filter({hasText:'incomplete'}).waitFor();assert.equal(await restored.getByRole('button',{name:'Restore into empty library',exact:true}).count(),0);
  pass('Incomplete multipart selection refused before restore');
  await input.setInputFiles(files.toReversed());await restored.getByRole('button',{name:'Restore into empty library',exact:true}).click();await restored.getByText('Documents restored into the empty local library.',{exact:false}).waitFor();await restored.getByText('9 of 9 songs shown',{exact:true}).waitFor();
  const records=await restored.evaluate(async()=>{
    const db=await new Promise(r=>{const q=indexedDB.open('lucent-local-library-v1');q.onsuccess=()=>r(q.result);});
    const records=await new Promise(r=>{const q=db.transaction('documents').objectStore('documents').getAll();q.onsuccess=()=>r(q.result);});db.close();return records.map(r=>({id:r.id,revision:r.revision,deleted:r.deleted,customBytes:new TextEncoder().encode(r.document.custom).length}));
  });
  assert.equal(records.length,9);assert.equal(records.find(r=>r.id==='synthetic-8').deleted,true);assert.equal(records.find(r=>r.id==='synthetic-8').revision,9);assert.ok(records.every(r=>r.customBytes===2*(1024*1024-1024)));
  pass('Real IndexedDB restore preserves all large documents, revisions and archive state');
  await input.setInputFiles(files);await restored.getByRole('button',{name:'Restore into empty library',exact:true}).click();await restored.getByRole('alert').filter({hasText:'empty local library'}).waitFor();pass('Repeated restore refuses overwrite of populated library');
  await restoredContext.close();
} finally {await writeFile('evidence/backup-browser-results.json',JSON.stringify({date:new Date().toISOString(),browserVersion:browser.version(),results},null,2));await browser.close();server.close();}
