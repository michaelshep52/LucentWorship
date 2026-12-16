import {createAudienceChannel} from '../lib/audience-channel';
import {ensureHubMedia} from '../lib/local-media';
import {hubConnection} from '../lib/hub-client';
import { formatSlideContent } from '../lib/slide-content';
import { localId } from '../lib/local-id';
import { useCallback, useEffect, useState, useRef, useLayoutEffect } from 'react';
import { audienceMessage, isAudienceControl, requestAudienceWindow } from '../lib/audience-protocol';
import { createAudienceHealth } from '../lib/audience-health';
import OperatorMonitor from './OperatorMonitor';
import OperatorSlideRail from './OperatorSlideRail';
import './operator-live.css';
import NetworkLiveControls from './NetworkLiveControls';
import LiveQueue from './LiveQueue';
import LocalAppearance from './LocalAppearance';
import LocalHubPanel from './LocalHubPanel';
import DisplaySetup from './DisplaySetup';
import { useLocalAppearance } from '../lib/local-appearance';
import { getLiveCommand } from '../lib/live-controls';
import { rehearsalTransition, jumpRehearsalSlide } from '../lib/local-library/song-presentation';

export default function LocalRehearsal({ rehearsal: initialRehearsal, onClose, library, hasParentSync=false }) {
  const [theme, changeTheme] = useLocalAppearance();
  const [showConnections, setShowConnections] = useState(false);
  const [addContentRequest,setAddContentRequest]=useState(0);
  const [queueDirty, setQueueDirty] = useState(false);
  const [rehearsal, setRehearsal] = useState(initialRehearsal);
  const slideRef = useRef(null);
  const [session, setSession] = useState(() => localId());
  const [audienceStatus, setAudienceStatus] = useState('Not opened');
  const channelRef = useRef(null);
  const sequenceRef = useRef(0);
  const snapshotRef = useRef({ content: '', blank: true, style: undefined });
  const healthRef = useRef(createAudienceHealth());
  const popupRef = useRef(null);
  const publishRef = useRef(null);
  useEffect(() => { slideRef.current?.focus({preventScroll:true}); window.scrollTo(0,0); }, []);
  const [state, setState] = useState({ index: 0, blank: Boolean(rehearsal.initialBlank) });
  const cueCount = rehearsal.slides.length;
  const [previewIndex, setPreviewIndex] = useState(0);
  useEffect(() => { setPreviewIndex(state.index); }, [state.index]);
  useLayoutEffect(() => {
    setState(previous => previous.index < cueCount ? previous : { ...previous, index: cueCount - 1 });
    setPreviewIndex(previous => Math.min(previous, cueCount - 1));
  }, [cueCount]);
  const [canControl, setCanControl] = useState(true);
  const outputControlRef = useRef(true);
  const outputControl = useCallback(allowed => { outputControlRef.current = allowed; setCanControl(allowed); }, []);
  const [networkStarting, setNetworkStarting] = useState(false);
  const networkStartingRef = useRef(false);
  const networkPreparation = useCallback(starting => { networkStartingRef.current = starting; setNetworkStarting(starting); }, []);
  const advance = useCallback(command => { if (!networkStartingRef.current && outputControlRef.current) setState(previous => rehearsalTransition(previous, command, cueCount)); }, [cueCount]);
  useEffect(() => {
    const handle = event => {
      if ((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==='k'&&!event.target?.closest?.('input,textarea,select,[contenteditable=true]')) {event.preventDefault();setAddContentRequest(value=>value+1);return;}
      if (event.target?.closest?.('[data-slide-rail]')) return;
      const command = getLiveCommand(event);
      if (['next', 'previous', 'blank', 'unblank'].includes(command)) { event.preventDefault(); advance(command); }
    };
    window.addEventListener('keydown', handle);
    return () => window.removeEventListener('keydown', handle);
  }, [advance]);
  function jumpToSlide(event) {
    if (networkStartingRef.current || !outputControlRef.current) return;
    const index = Number(event.target.value);
    if (!Number.isInteger(index) || index < 0 || index >= rehearsal.slides.length) return;
    setState(previous => jumpRehearsalSlide(previous, index, rehearsal.slides.length));
    slideRef.current?.focus();
  }
  const mainIndex = Math.min(state.index, rehearsal.slides.length - 1);
  const rawSlide = rehearsal.slides[mainIndex];
  const mediaKey=rawSlide?.style?.background_media?.kind==='video'?rawSlide.style.background_media.id:null;
  const mediaCue=useRef({id:null,started:null});
  const timerCue=useRef({id:null,deadline:null}),[timerNow,setTimerNow]=useState(()=>Date.now());
  useLayoutEffect(()=>{
    if(mediaCue.current.id!==mediaKey)mediaCue.current={id:mediaKey,started:null};
    if(!state.blank&&!mediaCue.current.started)mediaCue.current.started=Date.now();
    if(timerCue.current.id!==rawSlide?.id)timerCue.current={id:rawSlide?.id,deadline:null};
    if(rawSlide?.type==='countdown'&&!state.blank&&!timerCue.current.deadline)timerCue.current.deadline=Date.now()+rawSlide.countdown_seconds*1000;
    setTimerNow(Date.now());
  },[rawSlide?.id,rawSlide?.type,rawSlide?.countdown_seconds,state.blank,mediaKey]);
  useEffect(()=>{if(rawSlide?.type!=='countdown'&&rawSlide?.style?.background_media?.kind!=='video')return;const timer=setInterval(()=>setTimerNow(Date.now()),200);return()=>clearInterval(timer);},[rawSlide?.type,rawSlide?.style?.background_media?.kind]);
  const remaining=timerCue.current.id===rawSlide?.id&&timerCue.current.deadline?Math.max(0,Math.ceil((timerCue.current.deadline-timerNow)/1000)):rawSlide?.countdown_seconds;
  const slide = rawSlide ? {...rawSlide,content:formatSlideContent(rawSlide,remaining),musician_text:rawSlide.type==='countdown'?'':rawSlide.musician_text,style:{...rawSlide.style,cue_key:rawSlide.id,...(rawSlide.style?.background_media?.kind==='video'?{media_time:mediaCue.current.id===mediaKey&&mediaCue.current.started?Math.min(86400,Math.max(0,(timerNow-mediaCue.current.started)/1000)):0}:{})}} : rawSlide;
  useLayoutEffect(() => { snapshotRef.current = { content: slide?.content || '', blank: state.blank || !slide || slide.type === 'blank', style: slide?.style }; }, [slide, state.blank]);
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined'&&!window['lucentDesktop']?.audience) { setAudienceStatus('This browser does not support a separate audience channel.'); return; }
    let channel;
    try { channel = createAudienceChannel(session); }
    catch { setAudienceStatus('Audience channel could not be opened.'); return; }
    const offWindow=window['lucentDesktop']?.audience?.onWindowState(session,closed=>{if(popupRef.current)popupRef.current.closed=closed;if(closed)setAudienceStatus('Audience window closed. Reopen it to resume output.');});
    channelRef.current = channel;
    sequenceRef.current = 0; healthRef.current = createAudienceHealth(); popupRef.current = null;
    const publish = (stop = false, replyTo = null) => {
      try { channel.postMessage(audienceMessage(session, ++sequenceRef.current, snapshotRef.current, stop, replyTo)); healthRef.current.published(sequenceRef.current); }
      catch {
        const message = 'Audience update failed; output will blank if updates stop. Reopen the audience window or check the display.';
        healthRef.current.failed(message); setAudienceStatus(message);
      }
    };
    publishRef.current = publish;
    channel.onmessage = event => {
      if (!isAudienceControl(event.data, session, sequenceRef.current)) return;
      if(event.data.type==='media-error'){setAudienceStatus(event.data.error);return;}
      if (event.data.type === 'request') publish(false, event.data.requestId ?? null);
      else if (healthRef.current.acknowledge(event.data.sequence)) setAudienceStatus(healthRef.current.status(popupRef.current?.closed));
    };
    const timer = setInterval(() => {
      const status = healthRef.current.status(popupRef.current?.closed);
      if (status) setAudienceStatus(status);
      publish();
    }, 1000);
    const stop = () => publish(true);
    const resume = event => { if (event.persisted) { setSession(localId()); setAudienceStatus('Browser restored the operator page. Reopen the audience window for a fresh session.'); } };
    window.addEventListener('pageshow', resume);
    window.addEventListener('pagehide', stop);
    return () => { stop(); offWindow?.(); clearInterval(timer); window.removeEventListener('pagehide', stop); window.removeEventListener('pageshow', resume); publishRef.current = null; channelRef.current = null; channel.onmessage = null; channel.close(); };
  }, [session]);
  useEffect(() => { publishRef.current?.(); }, [state.index, state.blank, slide?.content]);
  async function openAudience() {
    if (!channelRef.current) { setAudienceStatus('Audience channel is unavailable.'); return; }
    let result;const native=window['lucentDesktop']?.audience;
    if(native?.open){try{await native.open(session);result={opened:true,popup:{closed:false},message:'Window requested. Waiting for an audience acknowledgment.'};}catch{result={opened:false,message:'Audience window could not be opened. Reopen the presenter and retry.'};}}
    else result=requestAudienceWindow({origin:window.location.origin,session,openWindow:(...args)=>window.open(...args)});
    setAudienceStatus(result.message);
    if (result.opened) { popupRef.current = result.popup; healthRef.current.requested(); publishRef.current?.(); }
  }
  const mainPreviewIndex = Math.min(previewIndex, rehearsal.slides.length - 1);
  const rawPreview = rehearsal.slides[mainPreviewIndex];
  const preview = rawPreview ? {...rawPreview,content:formatSlideContent(rawPreview),musician_text:rawPreview.type==='countdown'?'':rawPreview.musician_text,style:{...rawPreview.style,cue_key:rawPreview.id}} : rawPreview;
  function sendPreview() {
    if (networkStartingRef.current || !outputControlRef.current) return;
    setState({ index: previewIndex, blank: false });
  }
  return <main className="operator-live" data-theme={theme}>
    <header className="operator-header"><div className="operator-presenter-brand"><img src="/lucent-mark.svg" alt="Lucent Worship"/><div><h1>{rehearsal.title}</h1><p>Live presenter • this service is your running order</p></div></div><div className="operator-header-actions"><button className="operator-button tone-violet" disabled={networkStarting||!library} onClick={()=>setAddContentRequest(value=>value+1)} title="Add content (⌘/Ctrl K)">Add content</button><DisplaySetup disabled={networkStarting}/><LocalAppearance theme={theme} onChange={changeTheme} /><button className="operator-button tone-lilac" onClick={()=>setShowConnections(true)}>Connections</button><button className="operator-button tone-violet" onClick={openAudience}>Open audience window</button><button className="operator-button back-to-editing" onClick={() => { if (!queueDirty || window.confirm('This live service has unsaved additions. Leave without saving them as a setlist?')) onClose(); }}>Back to editing</button></div></header>
    {rehearsal.warnings?.length>0&&<details className="operator-import-warnings"><summary>{rehearsal.warnings.length} cues have chord notes · audience lyrics remain available</summary><ul>{rehearsal.warnings.slice(0,40).map((warning,index)=><li key={index}>{warning}</li>)}</ul></details>}
    <NetworkLiveControls onPreparingChange={networkPreparation} onControlChange={outputControl} onPrepare={async(progress) => {setState(previous => ({ ...previous, blank: true }));await ensureHubMedia(rehearsal.slides,hubConnection(),progress);}} slide={slide} blank={state.blank} mainIndex={state.index} previewSlide={preview} renderMain={network => <div className={`operator-deck ${network.displayCount!==3?'has-two-displays':'has-three-displays'}`}>
      <OperatorSlideRail slides={rehearsal.slides} selectedIndex={mainPreviewIndex} liveIndex={network.paired ? network.index === null ? null : Math.min(network.index, rehearsal.slides.length - 1) : mainIndex} blank={network.paired ? network.frame.blank : state.blank} disabled={networkStarting} onSelect={setPreviewIndex} />
      <div className="operator-workspace"><div className="operator-program-header"><div className="operator-broadcast-bar">{network.broadcastControls}<p role="status" className="operator-network-status">{network.status}</p></div><div className="operator-program-pair">
      <section className="operator-program-main" aria-label="Main screen operator">
        <OperatorMonitor title={network.paired ? network.displayCount===1?'Program • Display 1':'Program • Displays 1 + 2' : 'Program • local audience'} label="Main program monitor" frame={network.paired ? network.frame : { content: slide?.content, style: slide?.style, blank: state.blank || slide?.type === 'blank' }} badge={network.paired ? network.badge : state.blank ? 'BLACK' : 'LIVE'} status={network.paired ? network.monitorStatus : audienceStatus} />
</section>{network.displayCount===3&&<section className="operator-program-third"><OperatorMonitor title="Program • Display 3" label="display 3 program monitor" musician frame={network.auxFrame} badge={network.auxBadge} status={network.auxStatus} /></section>}
      </div>      <div className="operator-program-controls"><button className="operator-button" onClick={() => advance('previous')} disabled={networkStarting || !canControl || state.index === 0} aria-label="Previous">←<span className="operator-step-label"> Previous</span></button><button className="operator-button" onClick={() => advance('blank')} disabled={networkStarting || !canControl} aria-label={state.blank ? 'Show slide' : 'Blank'}>{state.blank ? 'Show' : 'Blank'}</button><button className="operator-button" onClick={() => advance('next')} disabled={networkStarting || !canControl || state.index >= cueCount - 1} aria-label="Next"><span className="operator-step-label">Next </span>→</button><button className="operator-button send" disabled={networkStarting || !canControl} onClick={sendPreview}>Send to displays</button>{rawSlide?.type==='countdown'&&<button className="operator-button operator-countdown-reset" disabled={networkStarting||!canControl} onClick={()=>{timerCue.current.deadline=Date.now()+rawSlide.countdown_seconds*1000;setTimerNow(Date.now());}}>Restart countdown</button>}</div><p className="operator-muted">All displays • cue {state.index + 1} / {cueCount}. {network.displayCount===1?'Display 1: lyrics.':'Displays 1 + 2: lyrics.'} {network.displayCount===3?'Display 3: lyrics + chords.':''}</p></div><div className="operator-editors"><section className="operator-main" aria-label="Main cue controls">

        <div ref={slideRef} tabIndex={0} aria-label="Operator-only lyric cues" className="operator-preview">
          <OperatorMonitor title={`Preview • ${previewIndex + 1} of ${cueCount}`} label="Main preview monitor" frame={{ content: preview?.content, style: preview?.style, blank: preview?.type === 'blank' }} badge="NOT LIVE" preview />
          <p className="operator-muted">{preview?.section_label}</p><p className="operator-cue-text" aria-label="Selected slide text">{preview?.content || 'Blank slide'}</p>
          <div className="operator-next" aria-label="Upcoming slide"><strong>Up next after preview</strong>{formatSlideContent(rehearsal.slides[previewIndex + 1]) || (previewIndex + 1 < cueCount ? 'Last slide holds while display 3 continues' : 'End of service')}</div>
          {preview?.operator_notes && <p className="operator-notes" aria-label="Live operator notes">{preview.operator_notes}</p>}
          <p className="operator-muted" role="status">Live cue {state.index + 1} / {cueCount}{state.blank ? ' • blanked' : ''} • Previewing {previewIndex + 1}</p>
        </div>
      </section>{network.displayCount===3&&network.auxPanel}</div></div>
    </div>} />
    <details open className="operator-tools"><summary>Local audience and jump controls</summary><div>
      <p role="status">A recent acknowledgment confirms a received update; physical screen painting is not verified.</p>
      {rehearsal.items && <label>Jump to service item<select disabled={networkStarting || !canControl} aria-label="Jump to service item" value={rehearsal.items.filter(item => item.index <= state.index).at(-1)?.index ?? 0} onChange={jumpToSlide}>{rehearsal.items.map((item,index)=><option key={index} value={item.index}>{index + 1}. {item.title}</option>)}</select></label>}
      <label>{rehearsal.scope === 'local-service' ? 'Jump to slide' : 'Jump to lyric page'}<select disabled={networkStarting || !canControl} aria-label={rehearsal.scope === 'local-service' ? 'Jump to slide' : 'Jump to lyric page'} value={mainIndex} onChange={jumpToSlide}>{rehearsal.slides.map((item,index)=><option key={item.id} value={index}>{index + 1}. {item.section_label}</option>)}</select></label>
      <p>Thumbnail selection previews only. Send to displays reveals the preview. One Previous/Next/Blank control drives every display. Direct jumps and keyboard shortcuts follow the same cue and preserve blackout. Outside the thumbnail list, arrows or Space navigate, B toggles blackout, and Escape reveals the current cue.</p>
    </div></details>
    <div hidden={!showConnections} className="local-setup-overlay"><section className="local-setup-sheet" role="dialog" aria-label="Live connection setup" aria-modal="true"><div className="operator-header"><h2>Connect your devices</h2><button className="operator-button" onClick={()=>setShowConnections(false)}>Close connections</button></div><LocalHubPanel library={library} syncEnabled={!hasParentSync} expanded /></section></div>
    <LiveQueue openRequest={addContentRequest} library={library} rehearsal={rehearsal} onAppend={setRehearsal} onDirtyChange={setQueueDirty} disabled={networkStarting} />
  </main>;
}
