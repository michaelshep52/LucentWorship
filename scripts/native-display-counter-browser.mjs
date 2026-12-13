import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright';
import {mkdtemp,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {createHub,hubHttpHandler} from '../server/hub.cjs';
import {startLocalServer} from '../desktop/server.cjs';
import {presetDisplayLayout} from './test-display-setup.mjs';
import {openLibraryTools,closeLibraryTools} from './library-ui.mjs';
const engine=process.env.LUCENT_BROWSER_ENGINE||'chromium',reproduce=process.env.LUCENT_COUNTER_REPRODUCE==='1';
const directory=await mkdtemp(join(tmpdir(),'lucent-counter-browser-'));
const route=display=>({display,role:display===3?'aux':'audience',state:'playing',active:true,playbackReady:true,statusAgeMs:0,progressAgeMs:0});
let native={airplay:{supported:true,state:'ready',outputs:[route(1),route(2),route(3)]}},providerFailed=false,complete=false;
const hub=createHub({directory,setupCode:'SYNTHETIC-COUNTER',nativeDisplays:()=>{if(providerFailed)throw Error('Synthetic status unavailable');return native;}});
await hub.setDisplaySetup({count:3,expectedRevision:0});
const token=hub.command('pair',{code:'SYNTHETIC-COUNTER'}).token,phone=hub.command('pair',{code:hub.command('pair.create',{},token).code}).token;
let lastPublish=0,publishCount=0;const command=hub.command;hub.command=(operation,args,credential)=>{if(['live.start','live.stop'].includes(operation))console.log('LIVE',operation,credential===token?'desktop':'phone');const result=command(operation,args,credential);if(operation==='live.publish'){lastPublish=Date.now();publishCount++;}return result;};
const server=await startLocalServer('dist',4288,{requestHandler:hubHttpHandler(hub)}),origin='http://127.0.0.1:4288';
const browser=await(engine==='webkit'?webkit:chromium).launch({headless:true,...(engine==='chromium'?{args:['--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']}:{ }),...(engine==='chromium'&&process.platform==='darwin'?{executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'}:{})});
const results=[],errors=[],contexts=[];let desktop,mobile;
const pass=message=>{results.push(message);console.log('PASS '+message);};
async function operator(width,credential){
 const context=await browser.newContext({viewport:{width,height:width<500?844:1000}});contexts.push(context);await presetDisplayLayout(context,3);
 await context.addInitScript(({origin,token})=>localStorage.setItem('lucent-hub-connection-v1',JSON.stringify({url:origin,token})),{origin,token:credential});
 const page=await context.newPage();page.on('framenavigated',frame=>{if(frame===page.mainFrame())console.log('NAV',width,new URL(frame.url()).pathname);});page.setDefaultTimeout(15000);page.on('pageerror',error=>errors.push(error.message));await page.goto(origin+'/local-library');
 await page.getByRole('heading',{name:'Services',exact:true}).waitFor();await openLibraryTools(page);await page.getByLabel('Inspect complete service package',{exact:true}).setInputFiles(resolve('release/library-fixtures-chromium.zip'));
 await page.getByRole('button',{name:'Restore library with media',exact:true}).click();await page.getByRole('button',{name:'Open service Original full library service',exact:true}).waitFor();await closeLibraryTools(page);
 await page.getByRole('button',{name:'Open service Original full library service',exact:true}).click();await page.getByRole('button',{name:'Open presenter',exact:true}).click();return page;
}
const program=(page,text)=>page.getByLabel('Main program monitor',{exact:true}).waitFor({state:'visible'}).then(()=>page.getByLabel('Main program monitor',{exact:true}).getByText(text,{exact:true}).first().waitFor());
try{
 desktop=await operator(1440,token);assert.equal(await desktop.evaluate(()=>typeof window.lucentDesktop),'undefined');
 // Prepare both isolated libraries before starting a live lease. Restoring a
 // media archive during a live test can stall a headless renderer's heartbeat.
 if(!reproduce){mobile=await operator(390,phone);assert.equal(await mobile.evaluate(()=>typeof window.lucentDesktop),'undefined');await desktop.bringToFront();}
 await desktop.getByRole('button',{name:'Go Live',exact:true}).click();await desktop.getByRole('button',{name:'Show slide',exact:true}).click();
 if(reproduce){
  await desktop.getByText('0 main displays ready • hub confirmed',{exact:false}).waitFor();assert.equal(hub.command('live.status',{},token).nativeDisplays.outputs.filter(row=>row.role==='audience'&&row.connected).length,2);
  pass('Old built presenter reports zero while the authenticated hub has two healthy native AirPlay routes.');complete=true;
 }else{
  await desktop.getByText('2 lyric displays connected • hub confirmed',{exact:false}).waitFor();await desktop.getByText('1 chord display connected',{exact:false}).waitFor();
  pass('Desktop counts two AirPlay lyric routes and one chord route without counting internal encoder viewers.');
  await mobile.getByText('2 lyric displays connected • hub confirmed',{exact:false}).waitFor();assert.equal(await mobile.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
  await desktop.getByLabel('Main program monitor',{exact:true}).screenshot({path:`evidence/native-display-counter-${engine}-desktop.png`,animations:'disabled'});await mobile.getByLabel('Main program monitor',{exact:true}).screenshot({path:`evidence/native-display-counter-${engine}-phone.png`,animations:'disabled'});
  pass('A separately paired phone-sized web controller reads the same native counts from the hub with no desktop bridge.');
  native.airplay.outputs[1].state='disconnected';for(const page of [desktop,mobile])await page.getByText('1 lyric display connected • hub confirmed',{exact:false}).waitFor();
  native.airplay.outputs[1]=route(2);for(const page of [desktop,mobile])await page.getByText('2 lyric displays connected • hub confirmed',{exact:false}).waitFor();
  native.airplay.outputs[1].statusAgeMs=6000;await mobile.getByText('1 lyric display connected • hub confirmed',{exact:false}).waitFor();native.airplay.outputs[1]=route(2);
  pass('A disconnected or stale display drops out on both controllers; recovery restores only that connection.');
  await desktop.bringToFront();await desktop.getByRole('button',{name:'Next',exact:true}).click({noWaitAfter:true});await program(desktop,'Original moving welcome');await program(mobile,'Original moving welcome');
  await desktop.getByRole('button',{name:'Next',exact:true}).click({noWaitAfter:true});await program(desktop,'Original library lyric');await program(mobile,'Original library lyric');
  await desktop.getByRole('button',{name:'Blank',exact:true}).click({noWaitAfter:true});await desktop.getByRole('button',{name:'Show slide',exact:true}).waitFor();await mobile.getByText('2 lyric displays connected • hub confirmed',{exact:false}).waitFor();
  await desktop.getByRole('button',{name:'Show slide',exact:true}).click({noWaitAfter:true});await program(desktop,'Original library lyric');
  pass('Next and Blank/Show retain the two live transport connections while the hub program changes.');
  providerFailed=true;await mobile.getByText('Display connection status is out of date • hub confirmed',{exact:false}).waitFor();providerFailed=false;
  await mobile.getByText('2 lyric displays connected • hub confirmed',{exact:false}).waitFor();
  native.airplay={supported:true,state:'idle',outputs:[]};await mobile.getByText('0 lyric displays connected • hub confirmed',{exact:false}).waitFor();
  pass('Unavailable native status is visibly unconfirmed; stopping the sender removes all native connections.');
  await desktop.getByRole('button',{name:'End Live',exact:true}).click();assert.deepEqual(errors,[]);complete=true;
 }
}catch(error){
 const status=hub.command('live.status',{},token);console.error(JSON.stringify({hubActive:status.active,publishCount,lastPublishAge:Date.now()-lastPublish,errors,program:status.program?.audience?.content,desktopURL:desktop?.url(),desktopMonitor:await desktop?.getByLabel('Main program monitor',{exact:true}).innerText().catch(()=>null),mobileMonitor:await mobile?.getByLabel('Main program monitor',{exact:true}).innerText().catch(()=>null)}));throw error;
}finally{
 await browser.close();await new Promise(resolve=>server.close(resolve));hub.close();
 await writeFile(reproduce?'evidence/native-counter-reproduction.json':`evidence/native-display-counter-${engine}.json`,JSON.stringify({date:new Date().toISOString(),status:complete?(reproduce?'reproduced':'passed'):'failed',results,errors,limits:['Isolated synthetic library and simulated native transport reports served through the real authenticated hub.','No physical receivers or installed user profile; actual native routing is checked separately.']},null,2)+'\n');
}
