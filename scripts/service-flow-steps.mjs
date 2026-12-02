import assert from 'node:assert/strict';
export const serviceTitle='Synthetic Sunday service';
export async function editSaved(page,kind,title){
  const workspace=page.locator(`[aria-label="Local ${kind==='setlist'?'service':kind==='presentation'?'slide deck':kind} workspace"]`);
  await workspace.locator('aside > div').filter({has:page.getByText(title,{exact:true})}).getByRole('button',{name:`Edit ${kind==='setlist'?'service':kind==='presentation'?'slide deck':kind}`,exact:true}).click();
}
export async function createPreparedService(page,pass,openAudience){
  await page.getByRole('button',{name:'Songs',exact:true}).click();await page.getByLabel('Title',{exact:true}).fill('Synthetic service song');
  await page.getByLabel('Lyrics',{exact:true}).fill('Synthetic service lyric');await page.getByLabel('Lyrics + chords for display 3',{exact:true}).fill('[C] Synthetic service lyric [G]');
  await page.getByRole('button',{name:'Save on this device',exact:true}).click();await page.getByText('Song saved on this device.',{exact:false}).waitFor();
  await page.getByRole('button',{name:'Slide decks',exact:true}).click();
  await page.getByLabel('Slide deck title',{exact:true}).fill('Synthetic welcome');
  await page.getByLabel('Slide label',{exact:true}).fill('Welcome cue');await page.getByLabel('Slide text',{exact:true}).fill('Synthetic welcome text');
  await page.getByLabel('Slide background',{exact:true}).fill('#123456');await page.getByLabel('Slide text color',{exact:true}).fill('#abcdef');await page.getByLabel('Text size',{exact:true}).selectOption('64');await page.getByLabel('Alignment',{exact:true}).selectOption('left');
  await page.getByLabel('Operator notes (never sent to audience)',{exact:true}).fill('PRIVATE presentation cue');
  await page.getByRole('button',{name:'Add text slide',exact:true}).click();await page.getByLabel('Slide label',{exact:true}).fill('Closing cue');await page.getByLabel('Slide text',{exact:true}).fill('Synthetic closing text');
  await page.getByRole('button',{name:'Add blank slide',exact:true}).click();await page.getByRole('button',{name:'Move up',exact:true}).click();
  await page.getByRole('button',{name:'Duplicate slide',exact:true}).click();await page.getByRole('button',{name:'Remove slide',exact:true}).click();await page.getByRole('button',{name:'Undo last removal',exact:true}).click();await page.getByRole('button',{name:'Remove slide',exact:true}).click();
  assert.equal(await page.locator('[aria-label="Slide order"] li').count(),3);
  assert.equal(await page.getByLabel('Slide deck title',{exact:true}).inputValue(),'Synthetic welcome');
  await page.evaluate(()=>{window.serviceOriginalPut=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(record,...args){if(record?.collection==='presentations')throw new DOMException('Synthetic storage full','QuotaExceededError');return window.serviceOriginalPut.call(this,record,...args);};});
  await page.getByRole('button',{name:'Save slide deck on this device',exact:true}).click();await page.getByRole('alert').filter({hasText:'Synthetic storage full'}).waitFor();
  assert.equal(await page.getByLabel('Slide deck title',{exact:true}).inputValue(),'Synthetic welcome');assert.equal(await page.getByRole('button',{name:'Rehearse slide deck',exact:true}).isDisabled(),true);assert.equal(await page.getByRole('button',{name:'Services',exact:true}).isDisabled(),true);
  await page.evaluate(()=>{IDBObjectStore.prototype.put=window.serviceOriginalPut;});
  await page.getByRole('button',{name:'Save slide deck on this device',exact:true}).click();await page.getByText('Slide deck saved on this device.',{exact:true}).waitFor();
  pass('Failed local presentation save retains edits, blocks live/navigation and recovers by explicit save');
  pass('Presentation editor creates styled text and blank slides, orders/duplicates/removes/undoes and saves locally');
  await page.getByRole('button',{name:'New slide deck',exact:true}).click();await page.getByLabel('Slide deck title',{exact:true}).fill('Synthetic song pages');
  await page.getByRole('combobox',{name:'Saved song to add',exact:true}).selectOption({label:'Song: Synthetic service song'});await page.getByRole('button',{name:'Add song slides',exact:true}).click();
  await page.locator('[aria-label="Slide order"] button').first().click();await page.getByRole('button',{name:'Remove slide',exact:true}).click();
  assert.equal(await page.getByLabel('Slide text',{exact:true}).inputValue(),'Synthetic service lyric');await page.getByLabel('Slide label',{exact:true}).fill('Arranged verse');
  await page.getByRole('button',{name:'Save slide deck on this device',exact:true}).click();await page.getByText('Slide deck saved on this device.',{exact:true}).waitFor();
  pass('Saved song arrangement imports into editable presentation pages without changing the source song');
  if(openAudience){
    await page.getByRole('button',{name:'Rehearse slide deck',exact:true}).click();const audience=await openAudience();
    await audience.waitForFunction(()=>document.querySelector('main')?.innerText==='');await page.getByRole('button',{name:'Show slide',exact:true}).click();
    await audience.getByText('Synthetic service lyric',{exact:true}).waitFor();await page.getByRole('button',{name:'Back to editing',exact:true}).click();
    await audience.waitForFunction(()=>document.querySelector('main')?.innerText==='');await audience.close();
    pass('Saved song-derived presentation also goes live directly and stops cleanly without a setlist');
  }
  await page.getByRole('button',{name:'Services',exact:true}).click();await page.getByLabel('Service title',{exact:true}).fill(serviceTitle);
  const source=page.getByRole('combobox',{name:/Saved song or slide deck/});
  const add=async name=>{await source.selectOption({label:name});await page.getByRole('button',{name:'Add item to service',exact:true}).click();};
  await add('Slide deck: Synthetic welcome');await add('Song: Synthetic service song');await add('Slide deck: Synthetic welcome');
  await page.getByRole('button',{name:'Move up',exact:true}).click();await page.getByRole('button',{name:'Remove item',exact:true}).click();await page.getByRole('button',{name:'Undo last removal',exact:true}).click();await page.getByRole('button',{name:'Remove item',exact:true}).click();
  assert.equal(await page.locator('[aria-label="Service order"] li').count(),2);
  await page.locator('[aria-label="Service order"] button').first().click();await page.getByLabel('Operator notes (never sent to audience)',{exact:true}).fill('PRIVATE band cue');
  await page.getByRole('button',{name:'Save service on this device',exact:true}).click();await page.getByText('Service saved on this device.',{exact:true}).waitFor();
  pass('Setlist creates ordered song/presentation snapshots, supports repeats and removal recovery, and saves locally');
  await page.getByRole('button',{name:'Slide decks',exact:true}).click();await editSaved(page,'presentation','Synthetic welcome');
  await page.locator('[aria-label="Slide order"] button').first().click();await page.getByLabel('Slide text',{exact:true}).fill('Synthetic edited welcome');
  await page.getByRole('button',{name:'Save slide deck on this device',exact:true}).click();await page.getByText('Slide deck saved on this device.',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Services',exact:true}).click();await editSaved(page,'setlist',serviceTitle);
}
async function visibleText(audience,text){await audience.waitForFunction(text=>document.querySelector('main')?.innerText===text,text);}
export async function runPreparedService(page,openAudience,pass,{expectedWelcome='Synthetic edited welcome',screenshotPrefix='service'}={}){
  await page.getByRole('button',{name:'Open presenter',exact:true}).click();
  const audience=await openAudience();await visibleText(audience,'');await page.getByText(/acknowledged a recent channel update/).waitFor();
  await page.getByRole('button',{name:'Show slide',exact:true}).click();await visibleText(audience,expectedWelcome);
  await page.getByRole('combobox',{name:'Jump to slide',exact:true}).selectOption('2');await visibleText(audience,'Synthetic closing text');
  await page.getByRole('combobox',{name:'Jump to slide',exact:true}).selectOption('0');await visibleText(audience,expectedWelcome);
  const style=await audience.locator('main > div').evaluate(element=>({background:getComputedStyle(element).backgroundColor,color:getComputedStyle(element).color,align:getComputedStyle(element.querySelector('p')).textAlign}));
  assert.deepEqual(style,{background:'rgb(18, 52, 86)',color:'rgb(171, 205, 239)',align:'left'});
  await audience.screenshot({path:`evidence/${screenshotPrefix}-styled-audience.png`});
  assert.match(await page.getByLabel('Live operator notes',{exact:true}).innerText(),/PRIVATE/);assert.doesNotMatch(await audience.locator('body').innerText(),/PRIVATE|Up next|Selected cue/);
  await page.getByRole('button',{name:'Next',exact:true}).click();await visibleText(audience,'');
  await page.getByRole('button',{name:'Next',exact:true}).click();await visibleText(audience,'Synthetic closing text');
  await page.getByRole('button',{name:'Blank',exact:true}).click();await page.getByRole('button',{name:'Next',exact:true}).click();await visibleText(audience,'');
  await page.getByRole('button',{name:'Show slide',exact:true}).click();await visibleText(audience,'Synthetic service lyric');
  await page.getByRole('combobox',{name:'Jump to service item',exact:true}).selectOption('0');await visibleText(audience,expectedWelcome);
  await page.getByRole('button',{name:'Blank',exact:true}).click();await page.getByRole('combobox',{name:'Jump to service item',exact:true}).selectOption('3');await visibleText(audience,'');
  await audience.reload();await visibleText(audience,'');await page.getByRole('button',{name:'Show slide',exact:true}).click();await visibleText(audience,'Synthetic service lyric');
  await page.screenshot({path:`evidence/${screenshotPrefix}-operator.png`});await audience.screenshot({path:`evidence/${screenshotPrefix}-audience.png`});
  await page.getByRole('button',{name:'Back to editing',exact:true}).click();await visibleText(audience,'');await audience.close();
  pass('Full saved service starts black, applies styling, crosses text/blank/song cues, preserves blanking on jumps, refreshes audience, and keeps notes private');
}
