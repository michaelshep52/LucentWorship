/** Real app/receiver rehearsal; only the external Chrome process launch is mocked. */
import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright';
import {mkdtemp,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {createHub,hubHttpHandler} from '../server/hub.cjs';
import {startLocalServer} from '../desktop/server.cjs';
import {browserCastURL} from '../desktop/display-connections.cjs';
const engine=process.env.LUCENT_BROWSER_ENGINE||'chromium',origin='http://127.0.0.1:4288';
const hub=createHub({directory:await mkdtemp(join(tmpdir(),'lucent-church-beta-')),setupCode:'synthetic-beta-setup'});
const server=await startLocalServer('dist',4288,{requestHandler:hubHttpHandler(hub)});
const browser=await(engine==='webkit'?webkit:chromium).launch({headless:true,...(engine==='chromium'&&process.platform==='darwin'?{executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'}:{})});
const results=[],errors=[];let complete=false;const contexts=[];
const pass=m=>{results.push(m);console.log('PASS '+m);};
try{
 const context=await browser.newContext({viewport:{width:1366,height:900}});contexts.push(context);
 await context.exposeFunction('betaNativeDisplaySetup',(operation,args)=>operation==='get'?hub.getDisplaySetup():hub.setDisplaySetup(args));
 await context.addInitScript(origin=>{
  window.betaOutputURLs=[];window.betaChromeMissing=false;
  window.lucentDesktop={displaySetup:(operation,args)=>window.betaNativeDisplaySetup(operation,args),nativeAirPlay:async()=>({supported:false,state:'idle',outputs:[]}),networkStatus:async()=>({enabled:false,networks:[]}),enableHub:async()=>({url:origin,code:'synthetic-beta-setup',addresses:['https://192.168.20.5:47833'],networks:[]}),openBrowserDisplay:async url=>{if(window.betaChromeMissing)throw Error('Google Chrome is needed for Google Cast. Install Chrome, then try again.');window.betaOutputURLs.push(url);return true;},systemDisplays:async()=>true};
 },origin);
 const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(20000);
 await page.goto(origin+'/local-library');await page.getByRole('heading',{name:'Services',exact:true}).waitFor();
 const wizard=page.getByRole('dialog',{name:'Set up your displays',exact:true});await wizard.getByRole('button',{name:/Three displays/}).click();await wizard.getByRole('button',{name:'Save display setup',exact:true}).click();
 await page.getByLabel('Inspect complete service package',{exact:true}).setInputFiles(resolve('release/Church-Beta-Demo.lucent.zip'));await page.getByRole('button',{name:'Import service as new copy',exact:true}).click();await page.getByRole('button',{name:'Open service Church Beta Demo — Song, Scripture & Countdown (imported)',exact:true}).click();
 await page.getByRole('button',{name:'Open presenter',exact:true}).click();await page.getByRole('button',{name:'Connections',exact:true}).click();
 const panel=page.getByLabel('Device sync and display setup',{exact:true});await panel.getByRole('button',{name:'Open display 1 in Chrome',exact:true}).waitFor();assert.equal(await page.getByLabel('Native wireless displays',{exact:true}).count(),0);
 await page.evaluate(()=>{window.betaChromeMissing=true;});await panel.getByRole('button',{name:'Open display 1 in Chrome',exact:true}).click();await panel.getByRole('alert').filter({hasText:'Install Chrome'}).waitFor();
 await page.evaluate(()=>{window.betaChromeMissing=false;});
 for(const number of [1,2,3])await panel.getByRole('button',{name:`Open display ${number} in Chrome`,exact:true}).click();
 const urls=await page.evaluate(()=>window.betaOutputURLs);assert.equal(urls.length,3);assert.equal(urls[0],urls[1]);assert.notEqual(urls[0],urls[2]);for(const url of urls){assert.equal(new URL(url).origin,origin);assert.equal(new URL(url).pathname,'/local-display');}
 pass('Windows connection panel omits unsupported AirPlay, prepares host pairing automatically and retries after a missing-Chrome error');
 const outputs=[];for(const url of urls){const c=await browser.newContext();contexts.push(c);const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(browserCastURL(url,{origin:'http://127.0.0.1:47831'}));await p.getByLabel('display program',{exact:true}).waitFor();outputs.push(p);}
 const program=(p,text)=>p.waitForFunction(text=>document.querySelector('[aria-label="display program"]')?.innerText===text,text);
 for(const p of outputs)await program(p,'');await page.getByRole('button',{name:'Close connections',exact:true}).click();
 await page.getByRole('button',{name:'Go Live',exact:true}).click();await page.getByRole('button',{name:'Show slide',exact:true}).click();
 for(const p of outputs)await p.waitForFunction(()=>/Service begins in\n0[01]:[0-5]\d/.test(document.querySelector('[aria-label="display program"]')?.innerText||''));pass('Included demo imports as one saved service and runs its real countdown on three read-only outputs');
 await page.getByRole('button',{name:'Next',exact:true}).click();const lyrics='Morning light fills this room\nWe gather here as one';for(const p of outputs.slice(0,2))await program(p,lyrics);await program(outputs[2],'[C] Morning light fills this room\n[F] We gather here as [C] one');
 await page.getByRole('button',{name:'Blank',exact:true}).click();for(const p of outputs)await program(p,'');await page.getByRole('button',{name:'Show slide',exact:true}).click();await program(outputs[0],lyrics);
 await page.getByRole('button',{name:'Next',exact:true}).click();await page.getByRole('button',{name:'Next',exact:true}).click();for(const p of outputs)await p.waitForFunction(()=>document.querySelector('[aria-label="display program"]')?.innerText.includes('John 3:16'));
 pass('Shared Next/Blank/Show preserves two audience lyric outputs and chord-only differences; exact offline Scripture follows the song');
 await page.getByRole('button',{name:'Back to editing',exact:true}).click();await page.reload();await page.getByRole('heading',{name:'Services',exact:true}).waitFor();await page.getByRole('button',{name:'Open service Church Beta Demo — Song, Scripture & Countdown (imported)',exact:true}).waitFor();
 await page.getByRole('button',{name:/Display settings/}).click();const settings=page.getByRole('dialog',{name:'Display settings',exact:true});await settings.getByRole('button',{name:/Two matching displays/}).click();await settings.getByRole('button',{name:'Save display setup',exact:true}).click();
 await page.getByLabel('Device sync and display setup',{exact:true}).locator(':scope > summary').click();assert.equal(await page.getByRole('button',{name:'Open display 3 in Chrome',exact:true}).count(),0);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
 await page.screenshot({path:`evidence/church-beta-${engine}.png`,fullPage:true});pass('Demo survives refresh; two-display layout removes the third Chrome action without horizontal overflow');assert.deepEqual(errors,[]);complete=true;
}finally{
 await Promise.all(contexts.map(c=>c.close()));await browser.close();await new Promise(resolve=>server.close(resolve));hub.close();
 await writeFile(`evidence/church-beta-browser-${engine}.json`,JSON.stringify({date:new Date().toISOString(),status:complete?'passed':'failed',results,errors,limits:['External Chrome launch mocked; receiver routes are real isolated browser tabs.','No physical Chromecast selection, three simultaneous Cast sessions or phone trust enrollment verified.']},null,2)+'\n');
}
