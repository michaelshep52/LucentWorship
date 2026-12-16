import NativeChromecast from './NativeChromecast';
import NativeWirelessDisplays from './NativeWirelessDisplays';
import SecurePhoneSetup from './SecurePhoneSetup';
import PairedDevices from './PairedDevices';
import DisplaySetup from './DisplaySetup';
import {useDisplaySetup} from '../lib/display-setup';
import { useEffect, useRef, useState } from 'react';
import { hubConnection, hubRequest, normalizeHubURL, saveHubConnection, tvLink } from '../lib/hub-client';
import {ensureLocalMedia,ensureHubMedia} from '../lib/local-media';
import { createLibrarySync } from '../lib/library-sync';
import { selectLocalNetwork } from '../lib/display-connection';
import './local-connections.css';
const button='rounded border border-slate-500 px-3 py-2 disabled:opacity-40';
const input='w-full rounded border border-slate-500 bg-slate-900 p-2 text-white';
export default function LocalHubPanel({library, syncEnabled=true, expanded=false}) {
  const displaySetup=useDisplaySetup();
  const [connection,setConnection]=useState(hubConnection),[url,setURL]=useState(()=>hubConnection()?.url||window.location.origin);
  const [code,setCode]=useState(''),[publicURL,setPublicURL]=useState(()=>hubConnection()?.publicURL||hubConnection()?.url||window.location.origin);
  const [status,setStatus]=useState('Pair with a local hub to sync saved libraries and control display links.'),[syncStatus,setSyncStatus]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  const [conflicts,setConflicts]=useState([]),[pairCode,setPairCode]=useState(''),[links,setLinks]=useState(null);
  const [displays,setDisplays]=useState([]),[targets,setTargets]=useState({});
  const [securePhone,setSecurePhone]=useState(null),[nativeAvailable,setNativeAvailable]=useState(false),[castAvailable,setCastAvailable]=useState(false);
  const chromeSession=useRef(null);
  const [networks,setNetworks]=useState([]),[phoneURL,setPhoneURL]=useState(''),[hostDisplays,setHostDisplays]=useState(false),[,setTwoDisplaySupport]=useState(false),[networkEnabled,setNetworkEnabled]=useState(false),[remember,setRemember]=useState(false);
  const [automaticAddress,setAutomaticAddress]=useState(()=>localStorage.getItem('lucent-manual-display-address')!=='yes');
  const addressRef=useRef({phone:'',automatic:automaticAddress});addressRef.current.automatic=automaticAddress;
  const syncRef=useRef(null);const desktop=/** @type {any} */(window).lucentDesktop;
  useEffect(()=>{let active=true;if(desktop?.nativeCast)desktop.nativeCast('status').then(value=>{if(active)setCastAvailable(value.supported===true);}).catch(()=>{});return()=>{active=false;};},[desktop]);
  useEffect(()=>{let active=true;if(desktop?.nativeAirPlay)desktop.nativeAirPlay('status').then(value=>{if(active)setNativeAvailable(value.supported===true);}).catch(()=>{});return()=>{active=false;};},[desktop]);
  useEffect(()=>{
    if(!desktop?.networkStatus)return;
    let active=true;
    const check=async()=>{try{const state=await desktop.networkStatus();if(!active)return;setNetworkEnabled(state.enabled);setSecurePhone(state.securePhone||null);setRemember(Boolean(state.rememberPhoneAccess));setNetworks(state.networks);const next=selectLocalNetwork(state.networks,addressRef.current.phone);addressRef.current.phone=next;setPhoneURL(next);if(state.error)setError(state.error);const paired=hubConnection();if(next&&addressRef.current.automatic&&paired?.url===window.location.origin){setPublicURL(next);if(paired.publicURL!==next){setLinks(null);localStorage.setItem('lucent-hub-connection-v1',JSON.stringify({...paired,publicURL:next}));window.dispatchEvent(new Event('lucent-hub-address'));}}}catch{if(active)setError('Could not check phone access. Retry starting the local hub.');}};
    check();const timer=setInterval(check,5000);window.addEventListener('focus',check);return()=>{active=false;clearInterval(timer);window.removeEventListener('focus',check);};
  },[desktop]);
  useEffect(()=>{const changed=event=>{if(event.type==='storage'&&event.key!=='lucent-hub-connection-v1')return;const value=hubConnection();setConnection(value);if(value){setURL(value.url);setPublicURL(value.publicURL||value.url);}setLinks(null);};window.addEventListener('lucent-hub-settings',changed);window.addEventListener('storage',changed);return()=>{window.removeEventListener('lucent-hub-settings',changed);window.removeEventListener('storage',changed);};},[]);
  useEffect(()=>{
    if(!syncEnabled||!library||!connection)return;
    let active=true;
    const engine=createLibrarySync({library,request:async(operation,args)=>{const progress=message=>{if(active)setSyncStatus(message);};if(operation==='document.put')await ensureHubMedia(args.document,connection,progress);const reply=await hubRequest(connection,operation,args);if(operation==='document.get'&&reply)await ensureLocalMedia(reply.document,connection,progress);return reply;},storage:localStorage,onState:state=>{if(active){setSyncStatus(state.message);setConflicts(state.conflicts||[]);}}});syncRef.current=engine;
    const run=()=>engine.sync();run();const timer=setInterval(run,3000);window.addEventListener('lucent-library-committed',run);window.addEventListener('online',run);
    return()=>{active=false;engine.stop();if(syncRef.current===engine)syncRef.current=null;clearInterval(timer);window.removeEventListener('lucent-library-committed',run);window.removeEventListener('online',run);};
  },[library,connection,syncEnabled]);
  async function work(action){if(busy)return;setBusy(true);setError('');try{await action();}catch(reason){setError(reason.message||'Hub action failed. Local records were retained.');}finally{setBusy(false);}}
  async function pair(address,pairing,screenAddress){const normalized=normalizeHubURL(address);const result=await hubRequest({url:normalized,token:''},'pair',{code:pairing,label:desktop?'Host computer':'Phone or browser controller'});saveHubConnection({url:normalized,token:result.token,hubId:result.hubId,publicURL:screenAddress||normalized});setCode('');setPairCode('');setStatus('Paired. Checking saved documents.');}
  useEffect(()=>{let active=true;if(connection)hubRequest(connection,'info').then(info=>{if(active){setHostDisplays(info.capabilities?.hostDisplays===true);setTwoDisplaySupport(info.capabilities?.twoDisplaySetup===true);}}).catch(()=>{if(active){setHostDisplays(false);setTwoDisplaySupport(false);}});return()=>{active=false;};},[connection]);
  const openHostOutputs=(count=3)=>work(async()=>{const keys=await hubRequest(connection,'host.open-displays',{count});if(keys.opened!==count)throw new Error('Update the host app to use this display layout, then try again.');const base=normalizeHubURL(publicURL);setLinks({audience:tvLink(base,keys.audience),aux:tvLink(base,keys.aux),musician:tvLink(base,keys.musician),joinCodes:keys.joinCodes,expiresInSeconds:keys.expiresInSeconds});if(desktop?.displays)setDisplays(await desktop.displays());setStatus(count===1?'One lyric display window opened.':count===2?'Two lyric display windows opened. The third chord window and its presenter panels are hidden.':'Three host display windows opened. Place them on the connected displays, then Go Live.');});
  const connect=()=>work(()=>pair(url,code,publicURL));
  const enable=()=>work(async()=>{const local=await desktop.enableHub({rememberPhoneAccess:remember,credential:connection?.url===window.location.origin?connection.token:undefined});setNetworkEnabled(true);setSecurePhone(local.securePhone||null);setNetworks(local.networks||[]);setPhoneURL(local.addresses?.[0]||'');if(!local.paired)await pair(local.url,local.code,local.addresses?.[0]||local.url);setStatus(local.addresses?.length?'Phone access is listening. Open the phone address on a device on the same Wi-Fi to verify the connection.':'Hub enabled. No usable network address was detected; connect the computer to Wi-Fi or Ethernet and try again.');});
  const changeRemember=value=>{const previous=remember;setRemember(value);work(async()=>{try{await desktop.rememberPhoneAccess(value);}catch(error){setRemember(previous);throw error;}});};
  const selectPhone=value=>{setPhoneURL(value);addressRef.current.phone=value;if(automaticAddress&&connection?.url===window.location.origin){setPublicURL(value);savePublic(value);}};
  const stopPhone=()=>work(async()=>{await desktop.disableHub();setNetworkEnabled(false);setRemember(false);setPhoneURL('');setNetworks([]);setStatus('Phone access is off. Saved local content and pairing are retained.');});
  const makeLinks=()=>work(async()=>{if(!connection)throw new Error('Pair this device first.');const base=normalizeHubURL(publicURL);const keys=await hubRequest(connection,'viewers.create');if(desktop?.displays)setDisplays(await desktop.displays());setLinks({audience:tvLink(base,keys.audience),aux:tvLink(base,keys.aux),musician:tvLink(base,keys.musician),joinCodes:keys.joinCodes,expiresInSeconds:keys.expiresInSeconds});savePublic(base);});
  const connectNetworkDisplays=()=>work(async()=>{let active=connection,base=publicURL;
    if(desktop?.enableHub&&(!active||active.url===window.location.origin)){
      const local=await desktop.enableHub({rememberPhoneAccess:remember,credential:active?.token});const address=selectLocalNetwork(local.networks||[],phoneURL)||local.addresses?.[0];
      if(!address)throw new Error('Connect this computer to Wi-Fi or Ethernet, then try network displays again.');
      setNetworkEnabled(true);setSecurePhone(local.securePhone||null);setNetworks(local.networks||[]);setPhoneURL(address);base=automaticAddress?address:publicURL;
      if(!active||local.paired===false){const paired=await hubRequest({url:local.url,token:''},'pair',{code:local.code,label:'Host computer'});active={url:local.url,token:paired.token,hubId:paired.hubId,publicURL:base};}
    }
    if(!active)throw new Error('Pair this browser with the local hub first, then connect network displays.');
    base=normalizeHubURL(base);if(/^(localhost|127\.|\[::1\])/.test(new URL(base).hostname))throw new Error('Use this host’s Wi-Fi or Ethernet address in display address, then retry. A localhost address cannot connect other displays.');const keys=await hubRequest(active,'viewers.create');saveHubConnection({...active,publicURL:base});setPublicURL(base);
    setLinks({audience:tvLink(base,keys.audience),aux:tvLink(base,keys.aux),musician:tvLink(base,keys.musician),joinCodes:keys.joinCodes,expiresInSeconds:keys.expiresInSeconds});
    setStatus('Network display codes are ready. Open the receiver address on each display device; no extra video outputs are needed on this computer.');
  });
  async function ensureLocalConnection(localOnly=false){
    let active=connection;
    if(!active){
      const local=await desktop.enableHub({rememberPhoneAccess:remember});
      setNetworkEnabled(true);setSecurePhone(local.securePhone||null);setNetworks(local.networks||[]);setPhoneURL(local.addresses?.[0]||'');
      const reply=await hubRequest({url:local.url,token:''},'pair',{code:local.code,label:'Host computer'});
      active={url:local.url,token:reply.token,hubId:reply.hubId,publicURL:local.addresses?.[0]||local.url};saveHubConnection(active);
    }
    if(localOnly&&active.url!==window.location.origin)throw Error('Use this computer as the local hub before casting its live service.');
    return active;
  }
  const openChromeOutput=screen=>work(async()=>{
    const active=await ensureLocalConnection();
    let session=chromeSession.current;
    if(!session||session.url!==active.url||session.token!==active.token){session={url:active.url,token:active.token,keys:await hubRequest(active,'viewers.create')};chromeSession.current=session;}
    const role=screen===3?'aux':'audience';
    try{await desktop.openBrowserDisplay(tvLink(active.url,session.keys[role]));}catch(error){chromeSession.current=null;throw error;}
    setStatus(`Display ${screen} opened in Chrome with ${screen===3?'lyrics + chords':'lyrics'}. In that tab, choose Cast → Sources → Cast tab, then select its TV. Keep the output tab open.`);
  });
  function savePublic(base){const next={...connection,publicURL:base};localStorage.setItem('lucent-hub-connection-v1',JSON.stringify(next));window.dispatchEvent(new Event('lucent-hub-address'));}
  async function openTV(link,screen){const parsed=new URL(link);const key=new URLSearchParams(parsed.hash.slice(1)).get('key');const target=desktop?new URL('/local-display',window.location.origin):parsed;target.hash=new URLSearchParams({key,screen,...(desktop?{hub:normalizeHubURL(connection?.url||parsed.origin)}:{})}).toString();if(desktop?.openTV){await desktop.openTV(target.toString(),screen);return;}const opened=window.open(target.toString(),'lucent-'+screen,'popup,width=1280,height=720');if(!opened)throw new Error('Allow popups to open display windows.');opened.opener=null;}
  return <details open={expanded||undefined} className="local-connect" aria-label="Device sync and display setup">
    <summary className="cursor-pointer font-semibold">Connect devices{connection?' • paired':''}</summary>
    <div className="space-y-3 mt-3">
      <p>Choose a connection for this venue. One shared cue keeps your lyrics and chord displays together.</p>
      {castAvailable&&<NativeChromecast desktop={desktop} count={displaySetup.count} ensureConnection={ensureLocalConnection} phoneURL={phoneURL}/>}
      {nativeAvailable&&<NativeWirelessDisplays desktop={desktop} connection={connection} count={displaySetup.count} phoneURL={phoneURL}/>}
      {desktop&&<details className="other-display-connections" open={!(nativeAvailable||castAvailable)||undefined}><summary>{nativeAvailable||castAvailable?'Other receiver types and wired displays':'Chromecast and connected displays'}</summary><section className="display-connect-options" aria-label="Wireless receiver options">
        <div className="display-connect-option"><h3>AirPlay or wireless display</h3><p>Connect a receiver using this computer’s display controls, then place a Lucent output on the extended display.</p>{desktop.systemDisplays&&<button className="composer-button" disabled={busy} onClick={()=>work(()=>desktop.systemDisplays())}>Open system display settings</button>}<small>Receiver support and the number of independent displays depend on your computer.</small></div>
        <div className="display-connect-option"><h3>Chromecast / Google Cast</h3><p>Open each read-only output here, then select its TV in Chrome’s Cast menu. This beta requires Google Chrome on the host; the native AirPlay picker does not connect Chromecast.</p><div className="native-wireless-actions">{Array.from({length:displaySetup.count||0},(_,index)=><button key={index} className="composer-button" disabled={busy} onClick={()=>openChromeOutput(index+1)}>Open display {index+1} in Chrome</button>)}</div><small>Displays 1 and 2 use matching lyrics; display 3 uses lyrics + chords. Start with one TV. Three simultaneous Cast sessions, timing and disconnect recovery must be checked on your receivers; Lucent cannot confirm their physical playback. Cast the output tab, never the operator screen.</small></div>
      </section></details>}
      <section className="network-display-setup" aria-label="Network displays">
        <div><h3>Browser receivers</h3><p>For a TV browser or a receiver device: open the address and enter its code. Keep both devices on the same network.</p></div>
        <DisplaySetup disabled={busy}/>
        <button className="composer-button composer-save" disabled={busy||!displaySetup.count} onClick={connectNetworkDisplays}>{links?'Refresh display codes':'Connect network displays'}</button>
        {!links&&<p>Choose your display layout, then connect to get the address and codes.</p>}
        {links?.joinCodes&&<div className="local-display-codes" aria-label="Display join codes">
          <h3>Open this address on each display</h3><a href={normalizeHubURL(publicURL)+'/local-display'} target="_blank" rel="noreferrer">{normalizeHubURL(publicURL)}/local-display</a>
          <label><span>{displaySetup.count===1?'Display 1 • lyrics':'Displays 1 + 2 • matching lyrics'}</span><code aria-label="Lyrics display code">{links.joinCodes.audience}</code></label>
          {displaySetup.count===3&&<label><span>Display 3 • lyrics + chords</span><code aria-label="Chord display code">{links.joinCodes.aux}</code></label>}
          <p>Enter the matching code, then make each display fullscreen. Codes expire after 10 minutes; paired displays stay connected. Refresh codes to add or reconnect a receiver.</p>
        </div>}
        <details className="display-connection-help"><summary>How to connect a browser receiver</summary><ol><li>Open the address in each TV’s compatible browser, or on a receiver device connected to it.</li><li>Use the lyrics code on {displaySetup.count===1?'your display':'both matching displays'}{displaySetup.count===3?', and the chords code on the third':''}.</li><li>Go Live, then Show. Previous, Next and Blank keep every display in step.</li></ol></details>
        <p>No cable to the host is needed. A TV without a compatible browser needs an attached receiver device. Keep Lucent open and the host awake; internet and cloud accounts are unnecessary.</p>
      </section>
      {desktop&&<><label className="local-connect-remember"><input type="checkbox" aria-label="Remember phone access on this computer" checked={remember} disabled={busy} onChange={event=>changeRemember(event.target.checked)}/> Start phone access when Lucent opens</label><button className={button} disabled={busy} onClick={enable}>Use this computer as the local hub</button>{networkEnabled&&<button className={button} disabled={busy} onClick={stopPhone}>Turn off phone access</button>}</>}
      {desktop&&phoneURL&&<section aria-label="Phone and iPad connection" className="space-y-2 rounded border border-slate-600 p-3">
        <label className="block">Phone / iPad address<input className={input} readOnly value={phoneURL+'/local-library'} onFocus={event=>event.target.select()}/></label>
        {networks.length>1&&<label className="block">Network for phone<select aria-label="Network for phone" className={input} value={phoneURL} onChange={event=>selectPhone(event.target.value)}>{networks.map(network=><option key={network.url} value={network.url}>{network.url} • {network.kind==='lan'?'Local network':'VPN or other adapter'} ({network.name})</option>)}</select></label>}
        {securePhone?<SecurePhoneSetup setup={securePhone} phoneURL={phoneURL} desktop={desktop}/>:<p className="connection-privacy">This local HTTP connection is unencrypted. Use a trusted private network, or an HTTPS self-hosted hub for an untrusted network.</p>}
        <p>Keep Lucent open and this computer awake. Connect the phone or iPad to the same Wi-Fi, open this full address in Safari, then enter a code from Pair another device. Internet and a cloud account are unnecessary.</p>
        <p className="text-sm text-slate-300">If it will not open, check the selected network, allow Lucent through the computer's firewall, and avoid guest Wi-Fi that isolates devices. A browser on a Mac may also need Local Network access in System Settings → Privacy &amp; Security. A listening address alone does not prove the phone can reach it.</p>
      </section>}
      {!connection?<details open={!desktop||undefined}><summary>{desktop?'Connect to a different hub':'Pair this device'}</summary><label className="block">Hub address<input className={input} value={url} onChange={event=>setURL(event.target.value)} placeholder="http://hub-computer:8080"/></label><label className="block">Pairing code<input className={input} type="password" autoComplete="off" value={code} onChange={event=>setCode(event.target.value)}/></label><button className={button} disabled={busy||!code} onClick={connect}>Pair this device</button><p className="text-sm text-slate-300">Get a one-time pairing code from the host computer. For a self-hosted hub, use the setup code printed by its launcher. After pairing, use Pair another device below.</p></details>:<>
        {syncEnabled&&<button className={button} disabled={busy} onClick={()=>work(()=>syncRef.current?.sync())}>Check sync now</button>}{' '}<button className={button} disabled={busy} onClick={()=>{saveHubConnection(null);setConflicts([]);setStatus('Disconnected. Your local saved library was retained.');}}>Disconnect this device</button>{' '}
        <button className={button} disabled={busy} onClick={()=>work(async()=>setPairCode((await hubRequest(connection,'pair.create')).code))}>Pair another device</button>
        {pairCode&&<p>Enter this one-time code on the other device within 10 minutes: <code aria-label="New device pairing code">{pairCode}</code></p>}
        {desktop&&<label className="local-connect-remember"><input type="checkbox" aria-label="Use selected network for display links" checked={automaticAddress} onChange={event=>{const automatic=event.target.checked;setAutomaticAddress(automatic);localStorage.setItem('lucent-manual-display-address',automatic?'no':'yes');if(automatic&&phoneURL){setPublicURL(phoneURL);savePublic(phoneURL);setLinks(null);}}}/> Use the selected network for display links</label>}<label className="block">display address<input className={input} value={publicURL} onChange={event=>{setPublicURL(event.target.value);setAutomaticAddress(false);localStorage.setItem('lucent-manual-display-address','yes');}}/></label>
        <p className="text-sm text-slate-300">For other computers/display receivers, use the hub computer's network address. A localhost link works only on this computer. Remote browser sync uses the hub address; the Mac app can pair to a remote hub directly.</p>
        {hostDisplays&&<><button className={button} disabled={busy||!displaySetup.count} onClick={()=>openHostOutputs(displaySetup.count)}>Open {displaySetup.count||'configured'} {displaySetup.count===1?'display':'displays'}</button></>}<button className={button} disabled={busy} onClick={makeLinks}>Create display links</button>{' '}<button className={button} disabled={busy} onClick={()=>work(async()=>{await hubRequest(connection,'viewers.revoke');chromeSession.current=null;setLinks(null);setStatus('display links revoked. Create and open new links to reconnect screens.');})}>Revoke all display links</button>
        {links&&<details className="display-connection-help"><summary>Output links and placement</summary><section aria-label="display links" className="space-y-2">
          <label className="block">Main display link<input className={input} readOnly value={links.audience}/></label>
          <div className="flex gap-2 flex-wrap"><button className={button} onClick={()=>work(()=>openTV(links.audience,'tv1'))}>Open display 1</button>{displaySetup.count!==1&&<button className={button} onClick={()=>work(()=>openTV(links.audience,'tv2'))}>Open display 2 (same as display 1)</button>}{displaySetup.count===3&&<button className={button} onClick={()=>work(()=>openTV(links.aux,'tv3'))}>Open display 3 (lyrics + chords)</button>}</div>
          {displaySetup.count===3&&<label className="block">Display 3 lyrics + chords link<input className={input} readOnly value={links.aux}/></label>}<label className="block">Optional musician link<input className={input} readOnly value={links.musician}/></label>
          {desktop&&displays.length>0&&<div className="space-y-2"><p>Choose connected displays after opening each display window. Keep the operator screen separate.</p>{['tv1','tv2','tv3'].slice(0,displaySetup.count||2).map(name=><label key={name} className="block">Display {name.slice(-1)} placement<select className="mx-2 rounded bg-slate-900 p-2" aria-label={'Display '+name.slice(-1)+' placement'} value={targets[name]||''} onChange={event=>setTargets(previous=>({...previous,[name]:event.target.value}))}><option value="">Choose connected display</option>{displays.map(display=><option key={display.id} value={display.id}>{display.label} • {display.width}×{display.height}{display.primary?' • primary':''}</option>)}</select><button className={button} disabled={!targets[name]||busy} onClick={()=>work(()=>desktop.placeDisplay(name,Number(targets[name])))}>Place display {name.slice(-1)} fullscreen</button></label>)}</div>}
        </section></details>}
      </>}
      {desktop?.deviceAccess&&connection?.url===window.location.origin&&<PairedDevices desktop={desktop} connection={connection}/>}
      <p role="status">{status}</p>{connection&&syncStatus&&<p role="status" aria-label="Library sync status">{syncStatus}</p>}{error&&<p role="alert" className="text-red-200">{error}</p>}
      {conflicts.map(conflict=><div key={conflict.key} className="rounded border border-amber-400 p-3"><p>Both devices edited: {conflict.local?.document?.title||conflict.key}. Your local saved copy is retained.</p><button className={button} disabled={busy} onClick={()=>work(()=>syncRef.current.resolve(conflict.key,true))}>Keep both copies</button>{' '}<button className={button} disabled={busy} onClick={()=>work(()=>syncRef.current.resolve(conflict.key,false))}>Use hub copy</button></div>)}
    </div>
  </details>;
}
