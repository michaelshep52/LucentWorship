const { app, BrowserWindow, dialog, session, ipcMain, screen, shell } = require('electron');
const path = require('node:path');
const { startLocalServer } = require('./server.cjs');
const {createHub,hubHttpHandler}=require('./hub.cjs');
const os=require('node:os');
const {networkAddresses}=require('./network.cjs');
const {readHubSettings,writeHubSettings}=require('./settings.cjs');
const {createAssistant}=require('./assistant.cjs');
const {existsSync}=require('node:fs');
const {verifyBundledShell}=require('./integrity.cjs');
const {createUpdateChecker}=require('./updates.cjs');
// Test runs use an isolated profile, never the operator's real library.
if (process.env.LUCENT_TEST_PROFILE) app.setPath('userData', process.env.LUCENT_TEST_PROFILE);
let operator, server, lanServer, hub, createOperator, assistant; let lanEnabled=false,lanError='',rememberPhoneAccess=false; const outputWindows=new Map();
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (operator) { operator.restore(); operator.focus(); } else if(createOperator) createOperator(); });
  app.whenReady().then(async () => {
    const localFiles=verifyBundledShell(path.join(__dirname,'dist'));
    const assistantDirectory=app.isPackaged?path.join(process.resourcesPath,'local-assistant'):path.join(__dirname,'../release/local-assistant');
    assistant=createAssistant({directory:existsSync(path.join(assistantDirectory,'manifest.json'))?assistantDirectory:null,isLive:()=>hub?.isLive()});
    try { hub=createHub({assistant,onDisplayCountChange:async count=>{if(count===2){const third=outputWindows.get('tv3');if(third&&!third.isDestroyed())third.close();}},directory:path.join(app.getPath('userData'),'hub'),openDisplays:async(links,{count=3}={})=>{if(count===2){const third=outputWindows.get('tv3');if(third&&!third.isDestroyed())third.close();}for(const[name,key]of [['tv1',links.audience],['tv2',links.audience],...(count===3?[['tv3',links.aux]]:[])])await openDisplayWindow(origin+'/local-display#'+new URLSearchParams({key,screen:name,hub:origin}),name);if(operator){operator.restore();operator.focus();}}}); } catch {}
    server = await startLocalServer(path.join(__dirname, 'dist'),47831,{allowedHosts:['*'],requestHandler:hub?hubHttpHandler(hub):null});
    const origin = 'http://127.0.0.1:47831';
    // The packaged app owns this profile/origin and its bundled launch files.
    // Retire browser launch caches without touching IndexedDB, localStorage or pairing.
    await session.defaultSession.clearStorageData({origin,storages:['serviceworkers','cachestorage']});
    const startPhoneAccess=async()=>{if(!hub)throw new Error('Hub storage is unavailable. Local library data is still available.');if(!lanServer)lanServer=await startLocalServer(path.join(__dirname,'dist'),47832,{host:'0.0.0.0',allowedHosts:['*'],requestHandler:hubHttpHandler(hub)});lanEnabled=true;lanError='';};
    rememberPhoneAccess=readHubSettings(app.getPath('userData')).rememberPhoneAccess;
    if(rememberPhoneAccess)try{await startPhoneAccess();}catch(error){lanError='Phone access could not start. Check port 47832 and retry in Connection setup. '+error.message;}

    const permitted = url => {
      try { const parsed = new URL(url); return parsed.origin === origin && /^\/local-(library|audience|display)\/*$/.test(parsed.pathname) && (!parsed.search || (parsed.pathname === '/local-library' && parsed.search === '?recover=1')); }
      catch { return false; }
    };
    session.defaultSession.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
    // Bundled local code only; never contact a backend or an external asset.
    session.defaultSession.webRequest.onBeforeRequest((details, callback) => callback({ cancel: !details.url.startsWith(origin + '/') && !details.url.startsWith('blob:' + origin + '/') && !details.url.startsWith('data:') }));
    const tvSession=session.fromPartition('persist:lucent-tv');tvSession.setPermissionRequestHandler((_contents,_permission,callback)=>callback(false));tvSession.webRequest.onBeforeRequest((details,callback)=>callback({cancel:!details.url.startsWith(origin+'/')&&!details.url.startsWith('blob:'+origin+'/')&&!details.url.startsWith('data:')}));
    app.on('web-contents-created', (_event, contents) => {
      contents.on('did-create-window',(child,details)=>{const parsed=new URL(details.url);const name=new URLSearchParams(parsed.hash.slice(1)).get('screen') || 'audience'; if(['tv1','tv2','tv3','audience'].includes(name)){outputWindows.set(name,child);child.on('closed',()=>{if(outputWindows.get(name)===child)outputWindows.delete(name);});}});
      contents.on('will-navigate', (event, url) => { if (!permitted(url)) event.preventDefault(); });
      contents.setWindowOpenHandler(({ url }) => permitted(url) && ['/local-audience','/local-display'].includes(new URL(url).pathname)
        ? { action:'allow', outlivesOpener:true, overrideBrowserWindowOptions: { width:1280, height:720, autoHideMenuBar:true, webPreferences: { nodeIntegration:false, contextIsolation:true, sandbox:true, backgroundThrottling:false, preload:path.join(__dirname,'preload.cjs'), ...(new URL(url).pathname==='/local-display'?{partition:'persist:lucent-tv'}:{}) } } }
        : { action:'deny' });
    });
    const trusted=event=>{if(!operator||event.sender!==operator.webContents||new URL(event.senderFrame.url).origin!==origin||new URL(event.senderFrame.url).pathname!=='/local-library')throw new Error('Only the local operator can use desktop controls.');};
    ipcMain.handle('lucent:hub-request',async(event,args)=>{
      try{const senderURL=new URL(event.senderFrame.url);if(senderURL.origin===origin&&senderURL.pathname==='/local-display'&&['info','display.read','display.pair','media.stat','media.get'].includes(args.operation)){}else trusted(event);const target=new URL(args.url);if(!['http:','https:'].includes(target.protocol)||target.username||target.password||target.search||target.hash||target.pathname!=='/')throw new Error('Use a hub address only.');
       const operations=['media.stat','media.get','media.put','display.read','display.pair','info','pair','pair.create','viewers.create','viewers.revoke','inventory','document.get','document.put','host.open-displays','display.setup.get','display.setup.set','assistant.status','assistant.plan','assistant.cancel','live.start','live.publish','live.stop','live.status'];if(!operations.includes(args.operation))throw new Error('Unknown hub action.');
       const body=JSON.stringify({operation:args.operation,args:args.args});if(Buffer.byteLength(body)>3*1024*1024)throw new Error('Hub request is too large.');
       const response=await fetch(new URL('/api/hub/command',target.origin),{method:'POST',headers:{'Content-Type':'application/json',...(args.token?{Authorization:'Bearer '+args.token}:{})},body,redirect:'error',signal:AbortSignal.timeout(args.operation==='assistant.plan'?190000:7000)});
       const chunks=[];let bytes=0;for await(const chunk of response.body){bytes+=chunk.length;if(bytes>8*1024*1024)throw new Error('Hub response is too large.');chunks.push(chunk);}const result=JSON.parse(Buffer.concat(chunks).toString());return {...result,status:response.status};
      }catch{return {error:'Hub connection failed. Check the address, pairing and network.',status:503};}
    });
    const updates=createUpdateChecker({directory:app.getPath('userData'),currentVersion:app.getVersion(),platform:process.platform,arch:process.arch,isLive:()=>Boolean(hub?.isLive()),openExternal:url=>shell.openExternal(url),automaticAllowed:!process.env.LUCENT_TEST_PROFILE});
    ipcMain.handle('lucent:updates',async(event,{operation,args={}})=>{trusted(event);if(operation==='status')return updates.status();if(operation==='check')return updates.check({automatic:args.automatic===true});if(operation==='settings')return updates.settings(args.enabled);if(operation==='dismiss')return updates.dismiss();if(operation==='download')return updates.open();if(operation==='notes')return updates.open(true);throw Error('Unknown update action.');});
    ipcMain.handle('lucent:display-setup',async(event,{operation,args})=>{trusted(event);if(operation==='get')return hub.getDisplaySetup();if(operation==='set')return hub.setDisplaySetup(args);throw Error('Unknown display setup action.');});
    ipcMain.handle('lucent:assistant',async(event,{operation,args})=>{trusted(event);if(operation==='status')return assistant.status();if(operation==='cancel')return assistant.cancel();if(operation==='plan')return assistant.plan(args);throw Error('Unknown assistant action.');});
    ipcMain.handle('lucent:enable-hub',async(event,options={})=>{trusted(event);await startPhoneAccess();rememberPhoneAccess=options.rememberPhoneAccess===true;writeHubSettings(app.getPath('userData'),{rememberPhoneAccess});const networks=networkAddresses(os.networkInterfaces(),47832);return {url:origin,code:hub.createPairCode(),addresses:networks.map(network=>network.url),networks,rememberPhoneAccess};});
    ipcMain.handle('lucent:offline-status',event=>{trusted(event);return localFiles;});
    ipcMain.handle('lucent:remember-phone-access',(event,value)=>{trusted(event);rememberPhoneAccess=value===true;writeHubSettings(app.getPath('userData'),{rememberPhoneAccess});return {rememberPhoneAccess};});
    ipcMain.handle('lucent:network-status',event=>{trusted(event);return {enabled:Boolean(lanServer?.listening),networks:lanServer?.listening?networkAddresses(os.networkInterfaces(),47832):[],rememberPhoneAccess,error:lanError};});
    ipcMain.handle('lucent:disable-hub',async event=>{trusted(event);rememberPhoneAccess=false;writeHubSettings(app.getPath('userData'),{rememberPhoneAccess:false});if(lanServer){await new Promise((resolve,reject)=>{lanServer.close(error=>error?reject(error):resolve());lanServer.closeIdleConnections?.();});lanServer=null;}lanEnabled=false;return {enabled:false};});
    ipcMain.handle('lucent:open-browser-display',async(event,url)=>{trusted(event);const parsed=new URL(url);if(!['http:','https:'].includes(parsed.protocol)||parsed.username||parsed.password||parsed.pathname!=='/local-display'||parsed.search||!/^[a-f0-9]{64}$/.test(new URLSearchParams(parsed.hash.slice(1)).get('key')||''))throw new Error('Use a read-only Lucent display link.');await shell.openExternal(parsed.toString());return true;});
    const openDisplayWindow=async(url,name)=>{const parsed=new URL(url);if(!permitted(url)||parsed.pathname!=='/local-display'||!['tv1','tv2','tv3'].includes(name))throw new Error('Invalid display window.');
      const previous=outputWindows.get(name),bounds=previous&&!previous.isDestroyed()?previous.getBounds():null,fullscreen=previous&&!previous.isDestroyed()?previous.isFullScreen():false;if(previous&&!previous.isDestroyed())previous.close();
      const displayTitle=name==='tv3'?'Lucent • Display 3 — Lyrics + chords':`Lucent • Display ${name.slice(-1)} — Lyrics`;
      const child=new BrowserWindow({title:displayTitle,...(bounds||{width:1280,height:720}),backgroundColor:'#000000',autoHideMenuBar:true,webPreferences:{session:tvSession,nodeIntegration:false,contextIsolation:true,sandbox:true,backgroundThrottling:false,preload:path.join(__dirname,'preload.cjs')}});
      child.on('page-title-updated',event=>event.preventDefault());child.setTitle(displayTitle);outputWindows.set(name,child);child.on('closed',()=>{if(outputWindows.get(name)===child)outputWindows.delete(name);});parsed.hash=new URLSearchParams({...Object.fromEntries(new URLSearchParams(parsed.hash.slice(1))),start:'1'}).toString();await child.loadURL(parsed.toString());if(fullscreen)child.setFullScreen(true);return true;
    };
    ipcMain.handle('lucent:open-tv',(event,{url,name})=>{trusted(event);return openDisplayWindow(url,name);});
    ipcMain.handle('lucent:displays',event=>{trusted(event);return screen.getAllDisplays().map(display=>({id:display.id,label:display.label||'Display '+display.id,width:display.bounds.width,height:display.bounds.height,primary:display.id===screen.getPrimaryDisplay().id}));});
    ipcMain.handle('lucent:place-display',(event,{name,id})=>{trusted(event);const display=screen.getAllDisplays().find(item=>item.id===id),window=outputWindows.get(name);if(!display||!window)throw new Error('Open that display window and choose a connected display.');window.setFullScreen(false);window.setBounds(display.bounds);window.setFullScreen(true);return true;});
    createOperator=()=>{ operator = new BrowserWindow({ width:1280, height:900, icon:path.join(__dirname,'icon.png'), backgroundColor:'#000000', autoHideMenuBar:true, webPreferences: { nodeIntegration:false, contextIsolation:true, sandbox:true, backgroundThrottling:false, preload:path.join(__dirname,'preload.cjs') } });
    operator.on('closed', () => { operator = null; if(!lanEnabled&&!outputWindows.size)app.quit(); });
    operator.loadURL(origin + '/local-library'); };
    createOperator();
  }).catch(error => { dialog.showErrorBox('Lucent could not start', `${error.message}\nClose any other program using local port 47831 and reopen Lucent. Local library data was not changed.`); app.exit(1); });
  app.on('window-all-closed', () => {if(!lanEnabled)app.quit();});
  app.on('activate',()=>{if(!operator&&createOperator)createOperator();});
  app.on('will-quit', () => {assistant?.stop();server?.close();lanServer?.close();hub?.close();});
}
