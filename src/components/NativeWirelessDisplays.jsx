import {useEffect,useState} from 'react';
const outputLabel=output=>{
 if(!output)return 'Not connected';
 if(output.state==='playing')return 'Sending AirPlay video · buffered';
 if(output.state==='waiting')return 'Connecting · the TV is starting video…';
 if(output.state==='disconnected')return 'Connection lost';
 if(output.state==='stalled')return 'Video stopped advancing';
 if(output.state==='failed')return 'Player needs a retry';
 if(output.state==='preparing')return 'Preparing video…';
 return output.active?'AirPlay selected · checking video':'Ready to choose receiver';
};
const seconds=value=>Number.isFinite(value)?Math.round(value/1000)+'s ago':'never';
// Evidence for troubleshooting only. It never changes the connection count.
const evidenceLine=output=>{
 const e=output?.evidence;if(!e)return 'no player report yet';
 return [output.active?'AirPlay route active':'no AirPlay route reported',output.videoReady?'video decoding on this Mac':'no local video',`picker opened ${e.pickerOpened??0}×`,`route changes ${e.externalChanges??0}`,`stalls ${Math.max(0,e.stalls??0)}`,e.errorEvents?`player errors ${e.errorEvents}`:null,e.screens>1?`${e.screens} screens attached`:null].filter(Boolean).join(' · ');
};
const streamLine=stream=>stream?`this Mac fetched ${stream.selfSegments} (${seconds(stream.selfAgeMs)}) · other devices fetched ${stream.remoteSegments} (${seconds(stream.remoteAgeMs)}) · ${stream.remotePeers} other device${stream.remotePeers===1?'':'s'} in the last 10s`:'not running';
export default function NativeWirelessDisplays({desktop,connection,count,phoneURL}){
 const [state,setState]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[pollError,setPollError]=useState('');
 useEffect(()=>{let active=true;const check=()=>desktop.nativeAirPlay('status').then(value=>{if(active){setState(value);setPollError('');}}).catch(()=>{if(active)setPollError('Wireless display status is unavailable.');});check();const timer=setInterval(check,2000);return()=>{active=false;clearInterval(timer);};},[desktop]);
 async function trim(display,delayMs){setError('');try{setState(await desktop.nativeAirPlay('delay',{display,delayMs}));}catch(reason){setError(reason.message||'The display delay could not be changed.');}}
 async function action(operation,display){setBusy(true);setError('');try{setState(await desktop.nativeAirPlay(operation,{count,display,credential:connection?.token,network:phoneURL?new URL(phoneURL).hostname:undefined}));}catch(reason){setError(reason.message||'Wireless setup failed.');}finally{setBusy(false);}}
 const prepared=state?.state==='ready';
 return <section className="native-wireless-panel" aria-label="Native wireless displays">
  <div><span className="native-wireless-label">AIRPLAY · macOS</span><h3>Choose your wireless displays</h3><p>Choose each TV in Lucent. A small picker window opens on top for each display; a TV can take up to 15 seconds to start.</p></div>
  <div className="native-wireless-outputs">{Array.from({length:count||2},(_,index)=>{
   const output=state?.outputs[index],display=index+1,retry=['failed','stalled'].includes(output?.state);
   return <div key={display} aria-label={'AirPlay display '+display}>
    <strong>Display {display}</strong><span>{index===2?'Lyrics + chords':'Matching lyrics'}</span>
    <small aria-live="polite">{outputLabel(output)}</small>
    {prepared&&<button className="composer-button" disabled={busy} onClick={()=>action(retry?'reconnect':'select',display)} aria-label={(retry?'Retry AirPlay display ':'Choose AirPlay receiver for display ')+display}>{retry?'Retry this display':output?.active?'Change receiver':'Choose receiver'}</button>}
    {prepared&&output&&<div className="native-wireless-trim" role="group" aria-label={'Timing for display '+display}><button className="composer-button" disabled={!output.delayMs} onClick={()=>trim(display,Math.max(0,output.delayMs-100))} aria-label={'Show display '+display+' 0.1 seconds sooner'}>−</button><span aria-live="polite">{output.delayMs?'Held back '+(output.delayMs/1000).toFixed(1)+' s':'No delay'}</span><button className="composer-button" disabled={output.delayMs>=4000} onClick={()=>trim(display,Math.min(4000,(output.delayMs||0)+100))} aria-label={'Hold display '+display+' back 0.1 seconds'}>+</button></div>}
    {output?.error&&<small role="alert">{output.error}</small>}
   </div>;
  })}</div>
  <div className="native-wireless-actions"><button className="composer-button composer-save" disabled={busy||!state?.supported||!connection||!count} onClick={()=>action('start')}>{busy?'Preparing outputs…':prepared?'Choose / change AirPlay receivers':'Choose AirPlay receivers'}</button>{state?.state!=='idle'&&state?.state&&<button className="composer-button" disabled={busy} onClick={()=>action('stop')}>Disconnect wireless outputs</button>}</div>
  {prepared&&<p aria-live="polite">{state.outputs.filter(output=>output.state==='playing').length} of {count} AirPlay routes sending. Use the same Next, Previous and Blank controls for every output.</p>}
  {prepared&&count>1&&<p className="composer-muted"><strong>Line up your TVs:</strong> show a countdown or clock, then press + on whichever display changes first until they change together. Each press holds that display back 0.1 seconds, takes effect in a couple of seconds, and is remembered on this Mac.</p>}
  {!state?.supported&&<p>Native AirPlay requires the macOS build. Google Cast, Roku and Miracast use different protocols and are not connected by this picker.</p>}
  <p className="composer-muted">AirPlay video is buffered. Rehearse on your own TVs before a service. A selected route and advancing video do not confirm the current cue on the physical display. Closing a receiver picker keeps its output running; Disconnect stops all AirPlay outputs.</p>
  {state?.diagnostics&&(prepared||state.diagnostics.lastFailure||state.diagnostics.lastWriteIssue)&&<details className="composer-muted"><summary>Connection evidence for troubleshooting</summary>
   {prepared&&state.outputs.map(output=><p key={output.display}>Display {output.display}: {evidenceLine(output)}</p>)}
   {prepared&&Object.entries(state.diagnostics.streams||{}).map(([role,stream])=><p key={role}>{role==='aux'?'Chord':'Lyric'} video segments: {streamLine(stream)}</p>)}
   {state.diagnostics.lastWriteIssue&&<p>Last stream write {state.diagnostics.lastWriteIssue.recovered?'retry (recovered)':'retry'}: {new Date(state.diagnostics.lastWriteIssue.at).toLocaleTimeString()} · {state.diagnostics.writeRetries} write event{state.diagnostics.writeRetries===1?'':'s'} this session</p>}
   {state.diagnostics.lastFailure&&<p>Last stop: {new Date(state.diagnostics.lastFailure.at).toLocaleTimeString()} · {state.diagnostics.lastFailure.message}{state.diagnostics.lastFailure.detail?.domain?` [${state.diagnostics.lastFailure.detail.stage||'write'} · ${state.diagnostics.lastFailure.detail.domain} ${state.diagnostics.lastFailure.detail.code??''}${state.diagnostics.lastFailure.detail.underlyingCode!==undefined?' / '+state.diagnostics.lastFailure.detail.underlyingCode:''}]`:''}</p>}
   <p>This is evidence, not confirmation: only a reported AirPlay route with advancing video is counted as connected.</p>
  </details>}
  {(error||pollError||state?.error)&&<p role="alert">{error||pollError||state.error}</p>}
 </section>;
}
