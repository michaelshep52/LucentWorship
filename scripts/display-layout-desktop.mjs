import assert from 'node:assert/strict';
import {_electron} from './desktop-rehearsal.mjs';
import {mkdtemp,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {initialNativeDisplayLayout} from './test-display-setup.mjs';
const executablePath=resolve('release/Lucent Worship Local-darwin-arm64/Lucent Worship Local.app/Contents/MacOS/Lucent Worship Local');
const profile=await mkdtemp(join(tmpdir(),'lucent-layout-native-')),results=[];let app,page,complete=false;
const pass=text=>{results.push(text);console.log('PASS '+text);};
async function launch(){app=await _electron.launch({executablePath,env:{...process.env,LUCENT_TEST_PROFILE:profile}});page=await app.firstWindow();page.setDefaultTimeout(20000);await page.getByRole('heading',{name:'Services',exact:true}).waitFor();}
async function layout(count){await page.getByRole('button',{name:/^Display settings/}).first().click();const dialog=page.getByRole('dialog',{name:'Display settings',exact:true});await dialog.getByRole('button',{name:count===1?/One display/:count===2?/Two matching displays/:/Three displays/}).click();await dialog.getByRole('button',{name:'Save display setup',exact:true}).click();await page.getByRole('button',{name:`Display settings · ${count} ${count===1?'display':'displays'}`,exact:true}).first().waitFor();}
try{
 await launch();await initialNativeDisplayLayout(page,1);
 await app.evaluate(({shell})=>{globalThis.testDisplaySettings=[];shell.openExternal=async url=>{globalThis.testDisplaySettings.push(url);};});
 await page.evaluate(()=>window.lucentDesktop.systemDisplays());assert.deepEqual(await app.evaluate(()=>globalThis.testDisplaySettings),['x-apple.systempreferences:com.apple.Displays-Settings.extension']);pass('Native operator opens only the fixed Mac display-settings destination');const panel=page.getByLabel('Device sync and display setup',{exact:true});await panel.locator(':scope > summary').click();await panel.getByRole('button',{name:'Connect network displays',exact:true}).click();await panel.getByLabel('Lyrics display code',{exact:true}).waitFor();assert.equal(await panel.getByLabel('Chord display code',{exact:true}).count(),0);
 await panel.getByRole('button',{name:'Open 1 display',exact:true}).click();await panel.getByRole('status').filter({hasText:'One lyric display window opened.'}).waitFor();assert.equal(app.windows().length,2);const output=app.windows().find(window=>window!==page);assert.equal(await output.evaluate(async()=>{try{await window.lucentDesktop.systemDisplays();return false;}catch{return true;}}),true);pass('One-display native setup opens one output, hides the chord code and refuses desktop controls from the receiver');
 await layout(3);await panel.getByRole('button',{name:'Open 3 displays',exact:true}).click();await panel.getByRole('status').filter({hasText:'Three host display windows opened.'}).waitFor();assert.equal(app.windows().length,4);await panel.getByLabel('Chord display code',{exact:true}).waitFor();pass('Three-display native setup opens two lyric outputs and one chord output');
 await layout(2);assert.equal(app.windows().length,3);await layout(1);assert.equal(app.windows().length,2);pass('Reducing three to two then one closes unused native windows');
 await app.close();app=null;await launch();await page.getByRole('button',{name:'Display settings · 1 display',exact:true}).waitFor();pass('The one-display choice survives native app quit and relaunch');complete=true;
}finally{await app?.close();await writeFile('evidence/display-layout-desktop.json',JSON.stringify({date:new Date().toISOString(),status:complete?'passed':'failed',results,limits:['Isolated profile; native windows on one physical screen, not physical TVs.']},null,2)+'\n');}
