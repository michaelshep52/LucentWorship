import {CheckCircle2,ShieldAlert,ChevronDown} from 'lucide-react';
import {checkLocalMedia} from '../lib/local-media';
import { useEffect, useRef, useState } from 'react';
import { inspectOfflineWorker, waitForWorker } from '../lib/offline-launch';

/** Recheck actual files and saved data; registration alone is never readiness. */
export default function LocalOfflineSetup({ library, dirty, compact=false }) {
  const [status, setStatus] = useState('Offline launch has not been checked.');
  const [pending, setPending] = useState(false);
  const [expanded,setExpanded]=useState(false);
  const busy = useRef(false);
  const generation = useRef(0);
  const desktop=/** @type {any} */(window).lucentDesktop;
  const supportsOfflineLaunch = window.isSecureContext && 'serviceWorker' in navigator;
  useEffect(() => () => { generation.current++; }, []);
  async function check(prepare = false) {
    if (busy.current) return;
    if (!library) { setStatus('Opening your local library…'); return; }
    busy.current = true;
    const current = generation.current;
    const report = value => { if (current === generation.current) setStatus(value); };
    setPending(true);
    try {
      report('Checking offline files and saved documents…');
      if (!import.meta.env.PROD) throw new Error('Offline launch requires a production build.');
      if (desktop?.offlineStatus) {
        const files=await desktop.offlineStatus();if(!files.verified)throw new Error('Desktop files could not be verified. Reinstall a complete Lucent package.');
        const records=await library.snapshot();const mediaCount=await checkLocalMedia(records,prepare);
        report(`Desktop ready offline; ${records.length} saved documents readable; ${mediaCount} media files available. Keep a document backup for recovery.`);return;
      }
      if (!supportsOfflineLaunch) {
        report('Local editing and saving do not need internet. For display control, stay on the same Wi-Fi as a running paired hub. Launching after the hub stops requires offline installation at HTTPS or localhost.');
        return;
      }
      const script = new URL('/lucent-local-sw.js', window.location.origin).href;
      let registration = await navigator.serviceWorker.getRegistration('/');
      const previous = registration?.active || registration?.waiting || registration?.installing;
      if (previous && previous.scriptURL !== script) throw new Error('Another offline application controls this address; it was not changed.');
      if (prepare) {
        registration = await navigator.serviceWorker.register(script, { scope: '/', updateViaCache: 'none' });
        if (registration.installing) await waitForWorker(registration.installing, 30000, !registration.active);
        if (!registration.active && registration.waiting) await waitForWorker(registration.waiting, 30000, true);
      }
      if (registration?.waiting) throw new Error('Offline update is waiting. Finish rehearsal, close all Lucent windows, and reopen with the local server running to activate it.');
      const result = await inspectOfflineWorker(registration?.active, prepare);
      if (result.missing.length) throw new Error('Offline files are missing or damaged. Start the local server and use Prepare offline launch to repair them.');
      if (!navigator.serviceWorker.controller) throw new Error('Offline files installed. Reopen this local library to enable offline launch, then check again.');
      if (!library) throw new Error('Local library is unavailable. Reopen this page and restore a document backup if needed.');
      const collections = await Promise.all(['songs', 'presentations', 'scripture', 'setlists'].map(name => library.list(name, { includeDeleted: true })));
      const count = collections.flat().length;const mediaCount=await checkLocalMedia(collections.flat(),prepare);
      report(`Offline files verified; ${count} saved documents readable on this device; ${mediaCount} media files available. ${count === 0 ? 'Library is empty; restore a backup if you expected saved content. ' : ''}Keep backups; browser eviction can remove files and data.`);
    } catch (error) { report((error.message || 'Offline check failed.') + ' Start the local server and prepare offline launch again. If local data is missing, restore your document backup.'); }
    finally { busy.current = false; if (current === generation.current) setPending(false); }
  }
  useEffect(() => {
    const recheck = () => { if (!document.hidden) check(); };
    recheck();
    const timer = setInterval(recheck, 5000);
    window.addEventListener('focus', recheck);
    document.addEventListener('visibilitychange', recheck);
    navigator.serviceWorker?.addEventListener('controllerchange', recheck);
    return () => { clearInterval(timer); window.removeEventListener('focus', recheck); document.removeEventListener('visibilitychange', recheck); navigator.serviceWorker?.removeEventListener('controllerchange', recheck); };
  }, [library]);
  const details=<section className="my-4 rounded border border-slate-600 p-3" aria-label="Offline launch setup">
    <button className="rounded border border-slate-500 px-3 py-2 disabled:opacity-40" disabled={pending || !library || !supportsOfflineLaunch} onClick={() => {setExpanded(true);check(true);}}>{pending ? 'Checking readiness…' : desktop ? 'Check offline readiness' : 'Prepare offline launch'}</button>
    <p role="status" className="mt-2 text-sm">{status}</p>
    {dirty && <p className="mt-2 text-amber-200">This draft has unsaved changes. Save on this device before closing; offline checks cover saved documents.</p>}
    <a href="/local-library" className="underline">Local launch entry</a>
  </section>;
  if(!compact)return details;
  const ready=/^(Desktop ready offline|Offline files verified)/.test(status),checking=pending||status==='Offline launch has not been checked.';
  return <section className="local-offline-compact" aria-label="Offline launch status"><button type="button" className={`offline-status-toggle ${ready?'is-ready':checking?'':'is-attention'}`} aria-expanded={expanded} aria-label="Offline status details" onClick={()=>setExpanded(!expanded)}>{ready?<CheckCircle2/>:<ShieldAlert/>}<span>{ready?'Ready offline':checking?'Checking offline readiness…':'Offline setup needed'}</span><ChevronDown size={12}/></button>{!ready&&!expanded&&supportsOfflineLaunch&&<button className="composer-text-button" disabled={pending||!library} onClick={()=>{setExpanded(true);check(true);}}>Prepare offline launch</button>}{!ready&&!checking&&<p role="status" className="local-offline-warning">{status}</p>}{expanded&&<div className="local-offline-details">{details}</div>}</section>;
}
