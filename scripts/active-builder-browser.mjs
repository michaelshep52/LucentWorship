import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {writeFile} from 'node:fs/promises';
import {createServer} from 'vite';
import react from '@vitejs/plugin-react';
const require=createRequire(import.meta.url);const{chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const server=await createServer({configFile:false,plugins:[react()],resolve:{alias:[{find:'@/api/entities',replacement:resolve('tests/browser/builder-entities.js')},{find:'@',replacement:resolve('src')}]},server:{host:'127.0.0.1',port:4191,strictPort:true}});await server.listen();
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});const page=await browser.newPage();page.on('dialog',d=>d.accept());page.on('pageerror',error=>console.error(error));const results=[];
try {
  await page.goto('http://127.0.0.1:4191/tests/browser/active-builder.html');await page.locator('input').first().waitFor();
  const blank=page.getByRole('button',{name:/Blank/});
  await blank.click();await page.waitForFunction(()=>window.builderFixture.writes.length===1);
  await blank.click();await blank.click();
  assert.equal(await page.evaluate(()=>window.builderFixture.writes.length),1);
  await page.evaluate(()=>window.builderFixture.finish(0));await page.waitForFunction(()=>window.builderFixture.writes.length===2);
  assert.equal(await page.evaluate(()=>window.builderFixture.writes[1].slides.length),4);
  await page.evaluate(()=>window.builderFixture.finish(1));
  await page.getByRole('button',{name:'Save',exact:true}).first().waitFor({state:'visible'});
  results.push('Actual PresentationBuilder renders and serializes/coalesces overlapping autosaves into newest four-slide snapshot.');
  await blank.click();await page.waitForFunction(()=>window.builderFixture.writes.length===3);await page.evaluate(()=>window.builderFixture.finish(2,true));await page.getByRole('alert').filter({hasText:'autosave is paused'}).waitFor();
  await blank.click();await page.waitForTimeout(300);assert.equal(await page.evaluate(()=>window.builderFixture.writes.length),3);
  await page.getByRole('button',{name:'Go Live',exact:true}).click();await page.getByRole('alert').waitFor();assert.equal(await page.locator('input').first().inputValue(),'Synthetic active builder');
  await page.getByRole('button',{name:'Save',exact:true}).first().click();await page.waitForFunction(()=>window.builderFixture.writes.length===4);assert.equal(await page.evaluate(()=>window.builderFixture.writes[3].slides.length),6);
  await page.evaluate(()=>window.builderFixture.finish(3));await page.waitForFunction(()=>!document.querySelector('[role=alert]')&&!Array.from(document.querySelectorAll('[role=status]')).some(e=>e.textContent.includes('Unsaved')));
  results.push('Failed autosave pauses later writes, retains draft and blocks navigation; explicit Save resumes with newest six-slide snapshot.');
  for(const result of results)console.log('PASS',result);
} finally {await writeFile('evidence/active-builder-results.json',JSON.stringify({date:new Date().toISOString(),browserVersion:browser.version(),results,scope:'Actual routed component with synthetic persistence adapter; no cloud-auth or backend integration claim.'},null,2));await browser.close();await server.close();}
