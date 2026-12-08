import {createAudienceChannel} from '../lib/audience-channel';
import { localId } from '../lib/local-id';
import { useCallback, useEffect, useRef, useState } from 'react';
import LocalSlideOutput from '../components/LocalSlideOutput';
import { emptyAudienceState, receiveFreshAudienceState, expireAudienceState, suspendAudienceState } from '../lib/audience-protocol';

export default function LocalAudience() {
  const media=useRef({id:null,ready:true,error:''}),report=useRef(null);const changed=useCallback(state=>{media.current=state;report.current?.();},[]);
  const [display, setDisplay] = useState(emptyAudienceState);
  useEffect(() => {
    const session = new URLSearchParams(window.location.hash.slice(1)).get('session');
    // Invalid/unsupported/closed sessions remain black, with no operator text projected.
    if (!/^[0-9a-f-]{36}$/i.test(session || '') || typeof BroadcastChannel === 'undefined'&&!window['lucentDesktop']?.audience) return;
    let channel;
    try { channel = createAudienceChannel(session); } catch { return; }
    let current = suspendAudienceState(emptyAudienceState(), localId());
    const send = message => { try { channel.postMessage(message); } catch { current = suspendAudienceState(current, localId()); setDisplay(current); } };
    const requestFresh = () => { if (!current.stopped && !document.hidden) send({ version: 1, session, type: 'request', requestId: current.awaitingToken || undefined }); };
    const suspend = () => { current = suspendAudienceState(current, localId()); setDisplay(current); };
    const resume = () => { suspend(); requestFresh(); };
    const visibility = () => { if (document.hidden) suspend(); else resume(); };
    channel.onmessage = event => {
      if (document.hidden) return;
      const next = receiveFreshAudienceState(current, event.data, session, performance.now(), () => localId());
      if (next === current) return;
      current = next; setDisplay(next);
      if (current.awaitingToken) { requestFresh(); return; }
      if(!next.style?.background_media||media.current.ready&&media.current.id===next.style.background_media.id)send({ version: 1, session, type: 'ack', sequence: next.sequence });
    };
    report.current=()=>{if(current.blank||document.hidden||current.awaitingToken)return;if(media.current.ready)send({version:1,session,type:'ack',sequence:current.sequence});else if(media.current.error)send({version:1,session,type:'media-error',error:media.current.error.slice(0,300)});};
    requestFresh();
    const timer = setInterval(() => {
      if (!current.awaitingToken && expireAudienceState(current, performance.now()) !== current) suspend();
      requestFresh();
    }, 1000);
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('pagehide', suspend);
    window.addEventListener('pageshow', resume);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', visibility); window.removeEventListener('pagehide', suspend); window.removeEventListener('pageshow', resume); channel.close(); };

  }, []);
  return <main className="fixed inset-0 bg-black text-white flex items-center justify-center p-[5vw]" aria-label="Lucent audience output">
    <LocalSlideOutput content={display.content} appearance={display.style} blank={display.blank} onMediaState={changed} />
  </main>;
}
