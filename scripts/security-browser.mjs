import {openLibraryTools,closeLibraryTools} from './library-ui.mjs';
import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright';
import {writeFile,readFile} from 'node:fs/promises';
import {zipSync,unzipSync,strToU8,strFromU8} from 'fflate';
import {startLocalServer} from '../desktop/server.cjs';
import {presetDisplayLayout} from './test-display-setup.mjs';
const engine=process.env.LUCENT_BROWSER_ENGINE||'chromium',server=await startLocalServer('dist',4270),results=[];let browser,complete=false;
const pass=message=>{results.push(message);console.log('PASS '+message);};
try{
 browser=await(engine==='webkit'?webkit:chromium).launch({headless:true,...(engine!=='webkit'&&process.platform==='darwin'?{executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'}:{})});const context=await browser.newContext();await presetDisplayLayout(context);const page=await context.newPage();page.setDefaultTimeout(20000);
 await page.goto('http://127.0.0.1:4270/local-library');await page.getByRole('heading',{name:'Services',exact:true}).waitFor();
 await openLibraryTools(page);const input=page.getByLabel('Inspect complete service package',{exact:true});
 await input.setInputFiles({name:'hostile.zip',mimeType:'application/zip',buffer:Buffer.from(zipSync({'../escape':strToU8('attack')}))});
 await page.getByRole('alert').filter({hasText:/unexpected files/}).waitFor();assert.equal(await page.getByRole('dialog',{name:'Complete package review'}).count(),0);pass('Malicious archive is refused by the real worker before a restore action becomes available');
 await page.evaluate(()=>{window.Worker=class{constructor(){throw Error('Synthetic worker unavailable');}};});
 const valid=await readFile('release/library-fixtures-chromium.zip');await input.setInputFiles({name:'valid.zip',mimeType:'application/zip',buffer:valid});await page.getByRole('alert').filter({hasText:/could not start safely/}).waitFor();assert.equal(await page.getByRole('dialog',{name:'Complete package review'}).count(),0);pass('Worker startup failure produces a recovery message and leaves the library unchanged');
 await page.reload();await page.getByRole('heading',{name:'Services',exact:true}).waitFor();await openLibraryTools(page);await page.getByLabel('Inspect complete service package',{exact:true}).setInputFiles({name:'valid.zip',mimeType:'application/zip',buffer:valid});await page.getByRole('button',{name:'Restore library with media',exact:true}).click();await page.getByRole('button',{name:'Open service Original full library service',exact:true}).waitFor();await closeLibraryTools(page);pass('Refreshing after inspection failure restores the worker and successfully recovers a complete saved service');
 const payload='<img data-lucent-xss src=x onerror="window.__lucentXss=1">',files=unzipSync(valid);let changed=false;
 for(const name of Object.keys(files).filter(name=>name.startsWith('documents/'))){const document=JSON.parse(strFromU8(files[name]));for(const record of document.records)if(record.collection==='setlists'){record.document.title=payload;changed=true;}files[name]=strToU8(JSON.stringify(document));}assert.equal(changed,true);
 const isolated=await browser.newContext();await presetDisplayLayout(isolated);const imported=await isolated.newPage();await imported.goto('http://127.0.0.1:4270/local-library');await imported.getByRole('heading',{name:'Services',exact:true}).waitFor();await openLibraryTools(imported);await imported.getByLabel('Inspect complete service package',{exact:true}).setInputFiles({name:'literal-text.zip',mimeType:'application/zip',buffer:Buffer.from(zipSync(files))});await imported.getByRole('button',{name:'Restore library with media',exact:true}).click();await imported.getByRole('button',{name:'Open service '+payload,exact:true}).first().waitFor();await closeLibraryTools(imported);assert.equal(await imported.locator('img[data-lucent-xss]').count(),0);assert.equal(await imported.evaluate(()=>window.__lucentXss),undefined);pass('HTML-shaped imported service titles remain literal text, with no injected image or script execution');await isolated.close();complete=true;
}finally{await browser?.close();await new Promise(resolve=>server.close(resolve));await writeFile(`evidence/security-browser-${engine}.json`,JSON.stringify({date:new Date().toISOString(),status:complete?'passed':'failed',results},null,2)+'\n');}
