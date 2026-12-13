import {useEffect,useState} from 'react';
const outputLabel=output=>{
 if(!output)return 'Not connected';
 if(output.state==='playing')return 'Sending AirPlay video · buffered';
 if(output.state==='waiting')return 'AirPlay selected · waiting for video';
 if(output.state==='disconnected')return 'Connection lost';
 if(output.state==='stalled')return 'Video stopped advancing';
 if(output.state==='failed')return 'Player needs a retry';
 if(output.state==='preparing')return 'Preparing video…';
 return output.active?'AirPlay selected · checking video':'Ready to choose receiver';
};
export default function NativeWirelessDisplays({desktop,connection,count,phoneURL}){
 const [state,setState]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[pollError,setPollError]=useState('');
 useEffect(()=>{let active=true;const check=()=>desktop.nativeAirPlay('status').then(value=>{if(active){setState(value);setPollError('');}}).catch(()=>{if(active)setPollError('Wireless display status is unavailable.');});check();const timer=setInterval(check,2000);return()=>{active=false;clearInterval(timer);};},[desktop]);
 async function action(operation,display){setBusy(true);setError('');try{setState(await desktop.nativeAirPlay(operation,{count,display,credential:connection?.token,network:phoneURL?new URL(phoneURL).hostname:undefined}));}catch(reason){setError(reason.message||'Wireless setup failed.');}finally{setBusy(false);}}
 const prepared=state?.state==='ready';
 return <section className="native-wireless-panel" aria-label="Native wireless displays">
  <div><span className="native-wireless-label">NATIVE AIRPLAY PREVIEW · macOS</span><h3>Choose your wireless displays</h3><p>Choose each receiver in Lucent. Each display has its own player and retry control.</p></div>
  <div className="native-wireless-outputs">{Array.from({length:count||2},(_,index)=>{
   const output=state?.outputs[index],display=index+1,retry=['failed','stalled'].includes(output?.state);
   return <div key={display} aria-label={'AirPlay display '+display}>
    <strong>Display {display}</strong><span>{index===2?'Lyrics + chords':'Matching lyrics'}</span>
    <small aria-live="polite">{outputLabel(output)}</small>
    {prepared&&<button className="composer-button" disabled={busy} onClick={()=>action(retry?'reconnect':'select',display)} aria-label={(retry?'Retry AirPlay display ':'Choose AirPlay receiver for display ')+display}>{retry?'Retry this display':output?.active?'Change receiver':'Choose receiver'}</button>}
    {output?.error&&<small role="alert">{output.error}</small>}
   </div>;
  })}</div>
  <div className="native-wireless-actions"><button className="composer-button composer-save" disabled={busy||!state?.supported||!connection||!count} onClick={()=>action('start')}>{busy?'Preparing outputs…':prepared?'Choose / change AirPlay receivers':'Choose AirPlay receivers'}</button>{state?.state!=='idle'&&state?.state&&<button className="composer-button" disabled={busy} onClick={()=>action('stop')}>Disconnect wireless outputs</button>}</div>
  {prepared&&<p aria-live="polite">{state.outputs.filter(output=>output.state==='playing').length} of {count} AirPlay routes sending. Use the same Next, Previous and Blank controls for every output.</p>}
  {!state?.supported&&<p>Native AirPlay requires the macOS build. Google Cast, Roku and Miracast use different protocols and are not connected by this picker.</p>}
  <p className="composer-muted">AirPlay video is buffered. Multiple video routes still need a rehearsal on your Mac and receivers. A selected route and advancing video do not confirm the current cue on the physical display. Closing a receiver picker keeps its output running; Disconnect stops all AirPlay outputs.</p>
  {(error||pollError||state?.error)&&<p role="alert">{error||pollError||state.error}</p>}
 </section>;
}
