import {useEffect,useState} from 'react';
import {Download,RefreshCw} from 'lucide-react';
import ContentPickerDialog from './ContentPickerDialog';

export default function LocalUpdates({live=false,busy=false,availableOnly=false}){
 const api=window['lucentDesktop']?.updates;
 const [status,setStatus]=useState(null),[open,setOpen]=useState(false),[checking,setChecking]=useState(false),[message,setMessage]=useState('');
 useEffect(()=>{if(!api)return;let active=true;api('status').then(value=>{if(active)setStatus(value);}).catch(()=>{});return()=>{active=false;};},[api]);
 useEffect(()=>{if(!api||!status?.enabled||live||busy)return;let active=true;const check=()=>{if(navigator.onLine)api('check',{automatic:true}).then(value=>{if(active)setStatus(value);}).catch(()=>{});};check();window.addEventListener('online',check);const timer=setInterval(check,6*60*60*1000);return()=>{active=false;clearInterval(timer);window.removeEventListener('online',check);};},[api,status?.enabled,live,busy]);
 if(!api)return null;
 async function action(operation,args){setChecking(true);setMessage('');try{const value=await api(operation,args);setStatus(value);if(operation==='download')setMessage('Your download opens in the browser. Back up your library, finish presenting and quit Lucent before installing. Your current app keeps running until you replace it.');if(operation==='dismiss')setOpen(false);}catch(error){setMessage(error.message||'Could not check for updates. You can keep using this version.');}finally{setChecking(false);}}
 const candidate=status?.candidate;
 return <>{(!availableOnly||candidate)&&<button className={`composer-button ${candidate?'composer-save':''}`} disabled={live} onClick={()=>setOpen(true)}><Download size={16}/>{candidate?'Update available':'Updates'}</button>}{open&&!live&&<ContentPickerDialog title="Lucent updates" eyebrow="YOUR APP · YOUR CHOICE" onClose={()=>setOpen(false)} busy={checking}>
  <p>Installed version: <strong>{status?.version||'Checking…'}</strong></p>
  <p>Update checks use GitHub when you are online. Preparing and presenting work without them.</p>
  <label className="flex items-center gap-2 my-4"><input type="checkbox" checked={status?.enabled===true} onChange={event=>action('settings',{enabled:event.target.checked})}/>Check for updates when online</label>
  {candidate?<div className="rounded-xl border border-violet-400 p-4 my-4"><h3 className="text-lg font-semibold">Lucent {candidate.version} is available</h3><p>{candidate.file} · {Math.ceil(candidate.bytes/1048576)} MB</p><p>This opens the download for this computer. Installation is manual; no live service or saved library is replaced automatically.</p><div className="flex flex-wrap gap-3 mt-4"><button className="composer-button composer-save" disabled={busy} onClick={()=>action('download')}><Download size={16}/>Download update</button><button className="composer-button" onClick={()=>action('notes')}>Release notes</button><button className="composer-button" onClick={()=>action('dismiss')}>Keep current version</button></div>{busy&&<p>Save your changes before opening the update download.</p>}</div>:<p role="status">{status?.state==='offline'?'Could not reach GitHub. Keep using your current version and try again later.':status?.state==='current'?'You have the newest available download for this computer.':status?.state==='kept'?'You chose to keep this version. Future versions can still be offered.':'Check when you are ready. Updates never install automatically.'}</p>}
  <div className="flex flex-wrap gap-3 mt-4"><button className="composer-button" disabled={checking} onClick={()=>action('check',{automatic:false})}><RefreshCw size={16}/>{checking?'Checking…':'Check now'}</button><button className="composer-button" onClick={()=>setOpen(false)}>Not now</button></div>
  {message&&<p role="status" className="mt-4">{message}</p>}
 </ContentPickerDialog>}</>;
}
