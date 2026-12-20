const {createNativeAudienceBridge}=require('./native-audience.cjs');
const {hubOrigin,createReceiverGrant,receiverRequestAllowed,navigationAllowed}=require('./renderer-policy.cjs');
const {createNativeChromecast}=require('./native-chromecast.cjs');
const {createNativeAirPlay,createDiagnosticLog}=require('./native-airplay.cjs');
const {ensurePhoneIdentity,trustDownloadHandler,privateIP}=require('./secure-phone.cjs');
const {systemDisplayURL,chromeLaunch,browserCastURL}=require('./display-connections.cjs');
const {execFile,spawn}=require('node:child_process');
const { app, BrowserWindow, dialog, session, ipcMain, screen, shell, powerSaveBlocker } = require('electron');
const {createKeepAwake}=require('./keep-awake.cjs');
const path = require('node:path');
const { startLocalServer } = require('./server.cjs');
const {createHub,hubHttpHandler,sanitizeAudienceFrame}=require('./hub.cjs');
const os=require('node:os');
const {networkAddresses}=require('./network.cjs');
const {readHubSettings,writeHubSettings}=require('./settings.cjs');
const {createAssistant}=require('./assistant.cjs');
const {existsSync,chmodSync}=require('node:fs');
const {verifyBundledShell}=require('./integrity.cjs');
const {createUpdateChecker}=require('./updates.cjs');
const {createUpdateInstaller,updateStartup,installedRoot}=require('./update-installer.cjs');
// Test runs use an isolated profile, never the operator's real library.
if (process.env.LUCENT_TEST_PROFILE) app.setPath('userData', process.env.LUCENT_TEST_PROFILE);
const updateBase=process.env.LUCENT_TEST_PROFILE?path.join(path.dirname(app.getPath('userData')),path.basename(app.getPath('userData'))+'-updates'):path.join(app.getPath('appData'),'Lucent Update Recovery');
let updateHealth=null,updateStartupError=null,updateBusy=false;
if(app.isPackaged)try{const fs=require('node:fs');updateHealth=updateStartup({base:fs.existsSync(updateBase)?fs.realpathSync(updateBase):updateBase,installed:fs.realpathSync(installedRoot(process.execPath,process.platform)),profile:fs.existsSync(app.getPath('userData'))?fs.realpathSync(app.getPath('userData')):app.getPath('userData'),version:app.getVersion()});}catch(error){updateStartupError=error;}
const requestedTestOffset=Number(process.env.LUCENT_TEST_PORT_OFFSET||0),testOffset=process.env.LUCENT_TEST_PROFILE&&Number.isInteger(requestedTestOffset)&&requestedTestOffset>=0&&requestedTestOffset<=1000?requestedTestOffset:0;
const appPort=47831+testOffset,phonePort=47833+testOffset,setupPort=47832+testOffset,castPort=47835+testOffset;
let operator, server, lanServer, trustServer, phoneIdentity, hub, createOperator, assistant, airplay, chromecast; let lanEnabled=false,lanError='',rememberPhoneAccess=false,keepAwake=null; const outputWindows=new Map();
if(updateStartupError){dialog.showErrorBox('Lucent update',updateStartupError.message);app.exit(1);}
else if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (operator) { operator.restore(); operator.focus(); } else if(createOperator) createOperator(); });
  app.whenReady().then(async () => {
    if(process.platform!=='win32')try{chmodSync(app.getPath('userData'),0o700);}catch{}
    verifyBundledShell(path.join(__dirname,'dist'));
    const assistantDirectory=app.isPackaged?path.join(process.resourcesPath,'local-assistant'):path.join(__dirname,'../release/local-assistant');
    const nativeAudience=createNativeAudienceBridge({sanitizeFrame:sanitizeAudienceFrame,sendOperator:message=>operator?.webContents.send('lucent:audience-deliver',message),requestMedia:request=>operator?.webContents.send('lucent:audience-media-request',request)});app.once('will-quit',()=>nativeAudience.close());
    assistant=createAssistant({directory:existsSync(path.join(assistantDirectory,'manifest.json'))?assistantDirectory:null,isLive:()=>Boolean(hub?.isLive()||nativeAudience.isLive())});
    try { hub=createHub({assistant,nativeDisplays:()=>({airplay:airplay?.status(),chromecast:chromecast?.status()}),onDisplayCountChange:async count=>{if(airplay?.status().outputs.length&&airplay.status().outputs.length!==count)await airplay.stop();if(chromecast?.status().outputs.length&&chromecast.status().outputs.length!==count)await chromecast.stop();for(const name of ['tv1','tv2','tv3'].slice(count)){const extra=outputWindows.get(name);if(extra&&!extra.isDestroyed())extra.close();}},directory:path.join(app.getPath('userData'),'hub'),openDisplays:async(links,{count=3}={})=>{for(const name of ['tv1','tv2','tv3'].slice(count)){const extra=outputWindows.get(name);if(extra&&!extra.isDestroyed())extra.close();}for(const[name,key]of [['tv1',links.audience],...(count>=2?[['tv2',links.audience]]:[]),...(count===3?[['tv3',links.aux]]:[])])await openDisplayWindow(origin+'/local-display#'+new URLSearchParams({key,screen:name,hub:origin}),name);if(operator){operator.restore();operator.focus();}}}); } catch {}
    server = await startLocalServer(path.join(__dirname, 'dist'),appPort,{allowedHosts:['*'],localPeersOnly:true,requestHandler:hub?hubHttpHandler(hub):null});
    const origin = `http://127.0.0.1:${appPort}`;
    // The packaged app owns this profile/origin and its bundled launch files.
    // Retire browser launch caches without touching IndexedDB, localStorage or pairing.
    await session.defaultSession.clearStorageData({origin,storages:['serviceworkers','cachestorage']});
    const secureNetworks=()=>networkAddresses(os.networkInterfaces(),phonePort).filter(network=>privateIP(new URL(network.url).hostname)).map(network=>({...network,url:network.url.replace('http:','https:')}));
    const startPhoneAccess=async()=>{if(!hub)throw new Error('Hub storage is unavailable. Local library data is still available.');
      const networks=secureNetworks(),nextIdentity=ensurePhoneIdentity(app.getPath('userData'),networks.map(network=>new URL(network.url).hostname));
      if(!lanServer){lanServer=await startLocalServer(path.join(__dirname,'dist'),phonePort,{host:'0.0.0.0',allowedHosts:['*'],localPeersOnly:true,tlsOptions:nextIdentity.tlsOptions,requestHandler:hubHttpHandler(hub,{minimumCredentialGeneration:2})});}
      else lanServer.setSecureContext(nextIdentity.tlsOptions);
      phoneIdentity=nextIdentity;
      if(!trustServer)try{trustServer=await startLocalServer(path.join(__dirname,'dist'),setupPort,{host:'0.0.0.0',allowedHosts:['*'],localPeersOnly:true,requestHandler:trustDownloadHandler(phoneIdentity)});}catch(error){lanServer.close();lanServer=null;throw error;}
      lanEnabled=true;lanError='';};
    const refreshPhoneAccess=async()=>{
      let networks=lanServer?.listening?secureNetworks():[];
      if(lanServer?.listening){const hosts=[...new Set(['127.0.0.1',...networks.map(network=>new URL(network.url).hostname)])].sort();
        if(!phoneIdentity||JSON.stringify(phoneIdentity.hosts)!==JSON.stringify(hosts)||Date.parse(phoneIdentity.certExpires)<Date.now()+86400000)try{await startPhoneAccess();}catch{networks=[];lanError='Secure phone setup could not refresh for this network. Retry starting phone access; your local library was retained.';}
      }
      return networks;
    };
    const phoneRefreshTimer=setInterval(()=>{void refreshPhoneAccess().catch(()=>{});},30000);phoneRefreshTimer.unref();app.once('will-quit',()=>clearInterval(phoneRefreshTimer));
    const securePhoneInfo=()=>phoneIdentity?{label:phoneIdentity.label,fingerprint:phoneIdentity.fingerprint,expires:phoneIdentity.expires,setupPort,securePort:phonePort}:null;
    rememberPhoneAccess=readHubSettings(app.getPath('userData')).rememberPhoneAccess;
    if(rememberPhoneAccess)try{await startPhoneAccess();}catch(error){lanError='Phone access could not start. Check port 47832 and retry in Connection setup. '+error.message;}

    const permitted = url => {
      try { const parsed = new URL(url); return parsed.origin === origin && /^\/local-(library|audience|display)\/*$/.test(parsed.pathname) && (!parsed.search || (parsed.pathname === '/local-library' && parsed.search === '?recover=1')); }
      catch { return false; }
    };
    session.defaultSession.setPermissionCheckHandler(()=>false);
    session.defaultSession.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
    // Bundled local code only; never contact a backend or an external asset.
    session.defaultSession.webRequest.onBeforeRequest((details, callback) => callback({ cancel: !details.url.startsWith(origin + '/') && !details.url.startsWith('blob:' + origin + '/') && !details.url.startsWith('data:') }));
    const tvSession=session.fromPartition('persist:lucent-tv');tvSession.setPermissionCheckHandler(()=>false);tvSession.setPermissionRequestHandler((_contents,_permission,callback)=>callback(false));tvSession.webRequest.onBeforeRequest((details,callback)=>callback({cancel:!details.url.startsWith(origin+'/')&&!details.url.startsWith('blob:'+origin+'/')&&!details.url.startsWith('data:')}));
    const receiverGrants=new WeakMap();
    const registerReceiver=(contents,url)=>{try{const page=new URL(url);if(page.origin===origin&&page.pathname==='/local-audience'){nativeAudience.attach(contents.id,new URLSearchParams(page.hash.slice(1)).get('session'),message=>contents.send('lucent:audience-deliver',message));contents.once('destroyed',()=>nativeAudience.detach(contents.id));return;}receiverGrants.set(contents,createReceiverGrant(url,origin));}catch{receiverGrants.delete(contents);}};
    const mayNavigate=(contents,url)=>navigationAllowed(url,origin,contents===operator?.webContents);
    const audienceSession=session.fromPartition('lucent-audience');audienceSession.setPermissionCheckHandler(()=>false);audienceSession.setPermissionRequestHandler((_contents,_permission,callback)=>callback(false));audienceSession.webRequest.onBeforeRequest((details,callback)=>callback({cancel:!details.url.startsWith(origin+'/')&&!details.url.startsWith('blob:'+origin+'/')&&!details.url.startsWith('data:')}));
    app.on('web-contents-created', (_event, contents) => {
      contents.on('will-attach-webview',event=>event.preventDefault());
      contents.on('will-frame-navigate',event=>{if(event.isMainFrame===false||!mayNavigate(contents,event.url))event.preventDefault();});
      contents.on('will-redirect',(event,url)=>{if(!mayNavigate(contents,event.url||url))event.preventDefault();});
      contents.on('will-navigate', (event, url) => { if (!mayNavigate(contents,url)) event.preventDefault(); });
      // Chromium-created popups inherit their opener's storage. Native outputs are
      // created explicitly below with their own Session; renderer popups stay blocked.
      contents.setWindowOpenHandler(()=>({action:'deny'}));
    });
    const trusted=event=>{if(!operator||event.sender!==operator.webContents||event.senderFrame!==operator.webContents.mainFrame||new URL(event.senderFrame.url).origin!==origin||new URL(event.senderFrame.url).pathname!=='/local-library')throw new Error('Only the local operator can use desktop controls.');};
    const outputMain=event=>{if(event.senderFrame!==event.sender.mainFrame||new URL(event.senderFrame.url).origin!==origin||new URL(event.senderFrame.url).pathname!=='/local-audience')throw Error('Only an assigned audience output can request this data.');};
    ipcMain.handle('lucent:audience-open',async(event,sessionId)=>{
      trusted(event);if(typeof sessionId!=='string'||!/^[a-f0-9-]{36}$/i.test(sessionId))throw Error('Invalid audience session.');
      const url=origin+'/local-audience#'+new URLSearchParams({session:sessionId}),previous=outputWindows.get('audience');
      if(previous&&!previous.isDestroyed()){if(previous.webContents.getURL()===url){previous.restore();previous.focus();return true;}previous.close();}
      const child=new BrowserWindow({title:'Lucent • Audience',width:1280,height:720,backgroundColor:'#000000',autoHideMenuBar:true,webPreferences:{session:audienceSession,nodeIntegration:false,contextIsolation:true,sandbox:true,backgroundThrottling:false,preload:path.join(__dirname,'preload.cjs'),additionalArguments:['--lucent-audience-output']}});
      registerReceiver(child.webContents,url);outputWindows.set('audience',child);child.on('page-title-updated',event=>event.preventDefault());child.on('closed',()=>{if(outputWindows.get('audience')===child)outputWindows.delete('audience');if(operator&&!operator.isDestroyed())operator.webContents.send('lucent:audience-window-state',{session:sessionId,closed:true});});
      try{await child.loadURL(url);}catch(error){if(!child.isDestroyed())child.destroy();throw error;}return true;
    });
    ipcMain.handle('lucent:audience-post',(event,{session,message})=>{if(event.sender===operator?.webContents){trusted(event);return nativeAudience.publish(session,message);}outputMain(event);return nativeAudience.control(event.sender.id,session,message);});
    ipcMain.handle('lucent:audience-media',(event,{session,id,offset})=>{outputMain(event);return nativeAudience.media(event.sender.id,session,id,offset);});
    ipcMain.handle('lucent:audience-media-reply',(event,{requestId,result})=>{trusted(event);return nativeAudience.reply(requestId,result);});
    ipcMain.handle('lucent:hub-request',async(event,args)=>{
      try{if(event.senderFrame!==event.sender.mainFrame)throw Error('Only a main frame can use its assigned connection.');const senderURL=new URL(event.senderFrame.url),receiver=senderURL.origin===origin&&senderURL.pathname==='/local-display',grant=receiverGrants.get(event.sender);if(receiver){if(!receiverRequestAllowed(grant,args))throw Error('This output can only read its assigned hub and credential.');}else trusted(event);if(typeof args.url!=='string'||args.url.length>2048||typeof args.token!=='string'||args.token&&!/^[a-f0-9]{64}$/.test(args.token))throw Error('Invalid connection request.');const target=new URL(args.url);if(!['http:','https:'].includes(target.protocol)||target.username||target.password||target.search||target.hash||target.pathname!=='/')throw new Error('Use a hub address only.');
       hubOrigin(args.url);
       const operations=['media.stat','media.get','media.put','display.read','display.pair','info','pair','pair.create','viewers.create','viewers.revoke','inventory','document.get','document.put','host.open-displays','display.setup.get','display.setup.set','assistant.status','assistant.plan','assistant.cancel','live.start','live.publish','live.stop','live.status'];if(!operations.includes(args.operation))throw new Error('Unknown hub action.');
       const body=JSON.stringify({operation:args.operation,args:args.args});if(Buffer.byteLength(body)>3*1024*1024)throw new Error('Hub request is too large.');
       const response=await fetch(new URL('/api/hub/command',target.origin),{method:'POST',headers:{'Content-Type':'application/json',...(args.token?{Authorization:'Bearer '+args.token}:{})},body,redirect:'error',signal:AbortSignal.timeout(args.operation==='assistant.plan'?190000:7000)});
       const chunks=[];let bytes=0;for await(const chunk of response.body){bytes+=chunk.length;if(bytes>8*1024*1024)throw new Error('Hub response is too large.');chunks.push(chunk);}const result=JSON.parse(Buffer.concat(chunks).toString());if(receiver&&args.operation==='display.pair'&&response.ok&&/^[a-f0-9]{64}$/.test(result.result?.token||'')&&['audience','aux','musician'].includes(result.result?.role))grant.token=result.result.token;return {...result,status:response.status};
      }catch{return {error:'Hub connection failed. Check the address, pairing and network.',status:503};}
    });
    const updateBlocked=()=>Boolean(updateBusy||hub?.isLive()||nativeAudience.isLive());
    keepAwake=createKeepAwake({blocker:powerSaveBlocker,isNeeded:()=>Boolean(hub?.isLive()||nativeAudience.isLive()||outputWindows.size>0||['preparing','ready'].includes(airplay?.status().state)||['preparing','ready'].includes(chromecast?.status().state))});
    const updates=createUpdateChecker({directory:app.getPath('userData'),currentVersion:app.getVersion(),platform:process.platform,arch:process.arch,isLive:updateBlocked,openExternal:url=>shell.openExternal(url),automaticAllowed:!process.env.LUCENT_TEST_PROFILE});
    const updater=createUpdateInstaller({base:updateBase,profile:app.getPath('userData'),installed:installedRoot(process.execPath,process.platform),helper:path.join(process.resourcesPath,'native-cast',process.platform==='win32'?'LucentCast.exe':'LucentCast'),helperSHA256:app.isPackaged?require('./update-helper.json').sha256:null,version:app.getVersion(),isBlocked:updateBlocked,quit:()=>app.quit()});
    let updateRun=null;const updateStatus=()=>({...updates.status(),installation:updater.status()});
    ipcMain.handle('lucent:device-access',(event,{operation,args={}})=>{trusted(event);if(operation==='list')return hub.listDevices(args.credential);if(operation==='revoke')return hub.revokeDevice(args.id,args.credential);throw Error('Unknown device access action.');});
    ipcMain.handle('lucent:updates',async(event,{operation,args={}})=>{trusted(event);if(operation==='library-ready'){await updateHealth?.ready();return true;}if(operation==='editing'){updateBusy=args.busy===true;return true;}if(operation==='status')return updateStatus();if(operation==='check'){await updates.check({automatic:args.automatic===true});return updateStatus();}if(operation==='settings'){updates.settings(args.enabled);return updateStatus();}if(operation==='dismiss'){updates.dismiss();return updateStatus();}if(operation==='prepare'){await updater.prepare(updates.status().candidate);return updateStatus();}if(operation==='install'){await updater.install();return updateStatus();}if(operation==='update-now'){const candidate=updates.status().candidate;if(updateBlocked())throw Error('Finish live presentation and save your edits before updating.');if(!updater.status().supported||!candidate?.install)throw Error('This update needs a manual download on this computer.');if(!updateRun){const phase=updater.status().phase;const prepared=phase==='ready'?Promise.resolve():updater.prepare(candidate);updateRun=prepared.then(()=>updater.status().phase==='ready'&&!updateBlocked()?updater.install():null).catch(()=>{/* The installer publishes its own failure message. */}).finally(()=>{updateRun=null;});}return updateStatus();}if(operation==='cancel'){await updater.cancel();return updateStatus();}if(operation==='recovery'){const folder=updater.recovery();if(folder)shell.showItemInFolder(folder);return updateStatus();}if(operation==='download'){await updates.open();return updateStatus();}if(operation==='notes'){await updates.open(true);return updateStatus();}throw Error('Unknown update action.');});
    ipcMain.handle('lucent:display-setup',async(event,{operation,args})=>{trusted(event);if(operation==='get')return hub.getDisplaySetup();if(operation==='set')return hub.setDisplaySetup(args);throw Error('Unknown display setup action.');});
    ipcMain.handle('lucent:assistant',async(event,{operation,args})=>{trusted(event);if(operation==='status')return assistant.status();if(operation==='cancel')return assistant.cancel();if(operation==='plan')return assistant.plan(args);throw Error('Unknown assistant action.');});
    ipcMain.handle('lucent:enable-hub',async(event,options={})=>{trusted(event);await startPhoneAccess();rememberPhoneAccess=options.rememberPhoneAccess===true;writeHubSettings(app.getPath('userData'),{rememberPhoneAccess});let paired=false;if(options.credential)try{hub.listDevices(options.credential);paired=true;}catch{}const networks=secureNetworks();return {securePhone:securePhoneInfo(),url:origin,paired,code:paired?null:hub.createPairCode(),addresses:networks.map(network=>network.url),networks,rememberPhoneAccess};});
    // Per-display timing trim: a venue's own calibration, not library content.
    const delayFile=path.join(app.getPath('userData'),'airplay-display-delays.json');let savedDelays=null;try{const value=JSON.parse(require('node:fs').readFileSync(delayFile,'utf8'));if(Array.isArray(value)&&value.length===3)savedDelays=value;}catch{}
    airplay=createNativeAirPlay({
      initialDelays:savedDelays,onDelayChange:value=>{require('node:fs/promises').writeFile(delayFile,JSON.stringify(value),{mode:0o600}).catch(()=>{});},
      helper:path.join(app.isPackaged?process.resourcesPath:path.join(__dirname,'../release/native'),'Lucent Native.app/Contents/MacOS/LucentNative'),
      root:path.join(__dirname,'dist'),port:47834+testOffset,networks:()=>networkAddresses(os.networkInterfaces(),47834+testOffset),
      onDiagnostic:process.env.LUCENT_TEST_PROFILE?value=>{globalThis.nativeCastTestDiagnostic=value;}:null,
      // Sanitized route/stream evidence only. Kept outside the library profile.
      onEvent:createDiagnosticLog(path.join(process.env.LUCENT_TEST_PROFILE?path.join(app.getPath('userData'),'logs'):app.getPath('logs'),'airplay-diagnostics.jsonl')),
      onFocusOperator:()=>{if(operator&&!operator.isDestroyed()){operator.show();operator.focus();}else createOperator?.();},
      createCredentials:credential=>hub.createNativeViewerKeys(credential),revokeCredentials:keys=>hub.revokeNativeViewerKeys(keys),
      createRenderer:async(role,key,onPaint,onCrash)=>{
        const renderer=new BrowserWindow({show:false,width:1280,height:720,webPreferences:{session:tvSession,nodeIntegration:false,contextIsolation:true,sandbox:true,backgroundThrottling:false,offscreen:true,additionalArguments:['--lucent-video-encoder'],preload:path.join(__dirname,'preload.cjs')}});
        const web=renderer.webContents;web.setFrameRate(10);
        web.on('paint',(_event,_dirty,image)=>{try{onPaint(image.resize({width:1280,height:720}).toBitmap({scaleFactor:1}));}catch{onCrash();}});
        web.on('render-process-gone',onCrash);renderer.on('unresponsive',onCrash);
        const receiverURL=origin+'/local-display#'+new URLSearchParams({key,hub:origin,start:'1',screen:role==='aux'?'tv3':'tv1'});registerReceiver(renderer.webContents,receiverURL);try{await renderer.loadURL(receiverURL);}
        catch(error){if(!renderer.isDestroyed())renderer.destroy();throw error;}
        return {
          probe:()=>new Promise((resolve,reject)=>{
            const timer=setTimeout(()=>reject(Error('Video renderer timed out.')),1500);
            web.executeJavaScript(`Boolean(window.lucentDesktop?.isVideoEncoder && document.querySelector('[aria-label="display program"]'))`).then(value=>{clearTimeout(timer);resolve(value===true);},error=>{clearTimeout(timer);reject(error);});
          }),
          close:()=>{if(!renderer.isDestroyed())renderer.destroy();},
        };
      },
    });
    const castPackets=new Map();
    ipcMain.on('lucent:cast-packet',(event,packet)=>{const entry=castPackets.get(event.sender.id);if(entry&&event.senderFrame===event.sender.mainFrame)entry(packet);});
    const castHelper=path.join(app.isPackaged?process.resourcesPath:path.join(__dirname,`../release/cast-resources/${process.platform}-${process.arch}`),'native-cast',process.platform==='win32'?'LucentCast.exe':'LucentCast');
    const createCastRenderer=async(role,key,onPacket,onCrash)=>{
        const renderer=new BrowserWindow({show:false,width:1280,height:720,webPreferences:{session:tvSession,nodeIntegration:false,contextIsolation:true,sandbox:true,backgroundThrottling:false,offscreen:true,additionalArguments:['--lucent-video-encoder','--lucent-cast-encoder'],preload:path.join(__dirname,'preload.cjs')}});
        const web=renderer.webContents,senderId=web.id;web.setFrameRate(10);const began=performance.now();let latest=Buffer.alloc(1280*720*4),lastSent=-1;
        let packetWindow=Date.now(),packetCount=0;castPackets.set(web.id,packet=>{const now=Date.now();if(now-packetWindow>=1000){packetWindow=now;packetCount=0;}if(++packetCount>40){onCrash();return;}onPacket(packet);});
        web.on('paint',(_event,_dirty,image)=>{try{latest=image.resize({width:1280,height:720}).toBitmap({scaleFactor:1});}catch{onCrash();}});
        // Static lyrics must remain a continuous stream even when Chromium has no new paint.
        const frameTimer=setInterval(()=>{try{const timestamp=Math.round((performance.now()-began)*1000);if(timestamp<=lastSent)return;lastSent=timestamp;web.send('lucent:cast-frame',latest,timestamp);}catch{onCrash();}},100);
        web.on('render-process-gone',onCrash);renderer.on('unresponsive',onCrash);
        const close=()=>{clearInterval(frameTimer);castPackets.delete(senderId);if(renderer.isDestroyed())return Promise.resolve();return new Promise(resolve=>{const timer=setTimeout(()=>{if(!renderer.isDestroyed())renderer.destroy();resolve();},2000);renderer.once('closed',()=>{clearTimeout(timer);resolve();});renderer.destroy();});};
        const receiverURL=origin+'/local-display#'+new URLSearchParams({key,hub:origin,start:'1',screen:role==='aux'?'tv3':'tv1'});registerReceiver(renderer.webContents,receiverURL);try{await renderer.loadURL(receiverURL);}catch(error){close();throw error;}
        return {close,probe:()=>new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Renderer unresponsive.')),1500);web.executeJavaScript(`Boolean(window.lucentDesktop?.castEncoder && document.querySelector('[aria-label="display program"]'))`).then(value=>{clearTimeout(timer);resolve(value===true);},reason=>{clearTimeout(timer);reject(reason);});})};
      };
    chromecast=createNativeChromecast({helper:castHelper,root:path.join(__dirname,'dist'),directory:app.getPath('userData'),port:castPort,networks:()=>networkAddresses(os.networkInterfaces(),castPort),createCredentials:credential=>hub.createNativeViewerKeys(credential),revokeCredentials:keys=>hub.revokeNativeViewerKeys(keys),
      onDiagnostic:process.env.LUCENT_TEST_PROFILE?value=>{globalThis.nativeChromecastTestDiagnostic=value;}:null,
      createRenderer:createCastRenderer,
    });
    if(process.env.LUCENT_TEST_PROFILE)globalThis.lucentNativeCastTest={port:castPort,origin,manager:chromecast,helper:castHelper,replaceManager:manager=>{chromecast=manager;},createRenderer:createCastRenderer,createCredentials:credential=>hub.createNativeViewerKeys(credential),revokeCredentials:keys=>hub.revokeNativeViewerKeys(keys)};
    ipcMain.handle('lucent:native-cast',async(event,{operation,args={}})=>{trusted(event);if(operation==='status')return chromecast.status();if(operation==='scan')return chromecast.scan();if(operation==='stop'){await chromecast.stop();return chromecast.status();}if(operation==='forget')return chromecast.forget();if(operation==='reconnect')return chromecast.reconnect(args.display);if(operation==='start'){if(hub.getDisplaySetup().count!==args.count)throw Error('Save your display layout before connecting receivers.');return chromecast.start(args);}throw Error('Unknown native Cast action.');});
    ipcMain.handle('lucent:native-airplay',async(event,{operation,args={}})=>{trusted(event);if(operation==='status')return airplay.status();if(operation==='stop'){await airplay.stop();return airplay.status();}if(operation==='select')return airplay.select(args.display);if(operation==='reconnect')return airplay.reconnect(args.display);if(operation==='delay')return airplay.setDelay(args.display,args.delayMs);if(operation==='start'){if(hub.getDisplaySetup().count!==args.count)throw Error('Save your display layout before starting wireless outputs.');return airplay.start(args);}throw Error('Unknown wireless display action.');});
    ipcMain.handle('lucent:save-phone-certificate',async(event,kind)=>{trusted(event);if(!phoneIdentity)throw Error('Start secure phone access first.');if(!['ios','certificate'].includes(kind))throw Error('Choose a certificate format.');const result=await dialog.showSaveDialog(operator,{title:'Save public phone setup certificate',defaultPath:path.join(app.getPath('downloads'),kind==='ios'?'Lucent-phone.mobileconfig':'Lucent-phone.cer')});if(result.canceled)return false;require('node:fs').writeFileSync(result.filePath,kind==='ios'?phoneIdentity.profile:phoneIdentity.certificate,{mode:0o600});return true;});
    ipcMain.handle('lucent:offline-status' ,event=>{trusted(event);try{return verifyBundledShell(path.join(__dirname,'dist'));}catch{return {verified:false};}});
    ipcMain.handle('lucent:remember-phone-access',(event,value)=>{trusted(event);rememberPhoneAccess=value===true;writeHubSettings(app.getPath('userData'),{rememberPhoneAccess});return {rememberPhoneAccess};});
    ipcMain.handle('lucent:network-status',async event=>{trusted(event);return {enabled:Boolean(lanServer?.listening),networks:await refreshPhoneAccess(),securePhone:securePhoneInfo(),rememberPhoneAccess,error:lanError};});
    ipcMain.handle('lucent:disable-hub',async event=>{trusted(event);rememberPhoneAccess=false;writeHubSettings(app.getPath('userData'),{rememberPhoneAccess:false});if(lanServer){await new Promise((resolve,reject)=>{lanServer.close(error=>error?reject(error):resolve());lanServer.closeAllConnections?.();});lanServer=null;}if(trustServer){trustServer.closeAllConnections?.();await new Promise(resolve=>trustServer.close(resolve));trustServer=null;}lanEnabled=false;return {enabled:false};});
    ipcMain.handle('lucent:system-displays',async event=>{trusted(event);await shell.openExternal(systemDisplayURL(process.platform));return true;});
    ipcMain.handle('lucent:open-browser-display',async(event,url)=>{trusted(event);const launch=chromeLaunch(browserCastURL(url,{origin,localOrigins:secureNetworks().map(value=>new URL(value.url).origin)}));try{if(process.platform==='darwin')await new Promise((resolve,reject)=>execFile(launch.file,launch.args,{timeout:10000},error=>error?reject(error):resolve()));else await new Promise((resolve,reject)=>{const child=spawn(launch.file,launch.args,{detached:true,stdio:'ignore'});child.once('error',reject);child.once('spawn',()=>{child.unref();resolve();});});}catch{throw Error('Could not open Google Chrome. Install Chrome to use Google Cast, or choose a browser receiver.');}return true;});
    const openDisplayWindow=async(url,name)=>{const parsed=new URL(url);if(!permitted(url)||parsed.pathname!=='/local-display'||!['tv1','tv2','tv3'].includes(name))throw new Error('Invalid display window.');
      const previous=outputWindows.get(name),bounds=previous&&!previous.isDestroyed()?previous.getBounds():null,fullscreen=previous&&!previous.isDestroyed()?previous.isFullScreen():false;if(previous&&!previous.isDestroyed())previous.close();
      const displayTitle=name==='tv3'?'Lucent • Display 3 — Lyrics + chords':`Lucent • Display ${name.slice(-1)} — Lyrics`;
      const child=new BrowserWindow({title:displayTitle,...(bounds||{width:1280,height:720}),backgroundColor:'#000000',autoHideMenuBar:true,webPreferences:{session:tvSession,nodeIntegration:false,contextIsolation:true,sandbox:true,backgroundThrottling:false,preload:path.join(__dirname,'preload.cjs')}});
      registerReceiver(child.webContents,parsed.toString());child.on('page-title-updated',event=>event.preventDefault());child.setTitle(displayTitle);outputWindows.set(name,child);child.on('closed',()=>{if(outputWindows.get(name)===child)outputWindows.delete(name);});parsed.hash=new URLSearchParams({...Object.fromEntries(new URLSearchParams(parsed.hash.slice(1))),start:'1'}).toString();await child.loadURL(parsed.toString());if(fullscreen)child.setFullScreen(true);return true;
    };
    ipcMain.handle('lucent:open-tv',(event,{url,name})=>{trusted(event);return openDisplayWindow(url,name);});
    ipcMain.handle('lucent:displays',event=>{trusted(event);return screen.getAllDisplays().map(display=>({id:display.id,label:display.label||'Display '+display.id,width:display.bounds.width,height:display.bounds.height,primary:display.id===screen.getPrimaryDisplay().id}));});
    ipcMain.handle('lucent:place-display',(event,{name,id})=>{trusted(event);const display=screen.getAllDisplays().find(item=>item.id===id),window=outputWindows.get(name);if(!display||!window)throw new Error('Open that display window and choose a connected display.');window.setFullScreen(false);window.setBounds(display.bounds);window.setFullScreen(true);return true;});
    createOperator=()=>{ operator = new BrowserWindow({ width:1280, height:900, icon:path.join(__dirname,'icon.png'), backgroundColor:'#000000', autoHideMenuBar:true, webPreferences: { nodeIntegration:false, contextIsolation:true, sandbox:true, backgroundThrottling:false, preload:path.join(__dirname,'preload.cjs') } });
    operator.on('closed', () => { operator = null; if(!lanEnabled&&!outputWindows.size&&chromecast?.status().state!=='ready'&&airplay?.status().state!=='ready')app.quit(); });
    operator.loadURL(origin + '/local-library'); };
    createOperator();
  }).catch(error => { dialog.showErrorBox('Lucent could not start', `${error.message}\nClose any other program using local port 47831 and reopen Lucent. Local library data was not changed.`); app.exit(1); });
  app.on('window-all-closed', () => {if(!lanEnabled)app.quit();});
  app.on('activate',()=>{if(!operator&&createOperator)createOperator();});
  let finishingQuit=false;app.on('before-quit',event=>{if(!finishingQuit&&(airplay||chromecast)){event.preventDefault();finishingQuit=true;Promise.all([airplay?.stop(),chromecast?.stop()]).finally(()=>app.quit());}});
  app.on('will-quit', () => {keepAwake?.stop();assistant?.stop();server?.close();lanServer?.close();trustServer?.close();hub?.close();});
}
