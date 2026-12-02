import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {writeFile} from 'node:fs/promises';
import {startLocalServer} from '../desktop/server.cjs';
const server=await startLocalServer('dist',4194);
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
const page=await browser.newPage();let cycles=0;
try{
 await page.goto('http://127.0.0.1:4194/local-library');await page.getByText('Local library ready.',{exact:false}).waitFor();
 for(let index=0;index<20;index++){
  await page.getByRole('button',{name:'Slide decks',exact:true}).click();
  const title='Synthetic rapid title '+index;
  await page.getByLabel('Slide deck title',{exact:true}).fill(title);
  await page.getByLabel('Slide label',{exact:true}).fill('Synthetic cue '+index);
  await page.getByLabel('Slide text',{exact:true}).fill('Synthetic rapid content '+index);
  await page.getByRole('button',{name:'Add blank slide',exact:true}).click();await page.getByRole('button',{name:'Move up',exact:true}).click();
  await page.getByRole('button',{name:'Duplicate slide',exact:true}).click();await page.getByRole('button',{name:'Remove slide',exact:true}).click();await page.getByRole('button',{name:'Undo last removal',exact:true}).click();
  assert.equal(await page.getByLabel('Slide deck title',{exact:true}).inputValue(),title);
  assert.equal(await page.getByRole('button',{name:'Services',exact:true}).isDisabled(),true);
  await page.getByRole('button',{name:'Discard slide deck changes',exact:true}).click();await page.getByRole('button',{name:'Songs',exact:true}).click();cycles++;
 }
 console.log('PASS',cycles,'rapid editor mount/edit/reorder/undo/discard cycles retain titles and protect navigation');
}finally{await writeFile('evidence/service-startup-results.json',JSON.stringify({date:new Date().toISOString(),browserVersion:browser.version(),passedCycles:cycles,expectedCycles:20},null,2));await browser.close();server.close();}
