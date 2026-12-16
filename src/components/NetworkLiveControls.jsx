import {useDisplaySetup} from '../lib/display-setup';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { hubConnection, hubRequest } from '../lib/hub-client';
import { localId } from '../lib/local-id';
import OperatorMonitor from './OperatorMonitor';
import { linkedDisplayFrames } from '../lib/linked-displays';
import { presenterDisplayConnections } from '../lib/display-connection';

export default function NetworkLiveControls({ slide, blank, mainIndex, previewSlide, onPrepare, onPreparingChange, onControlChange, renderMain }) {
  const displaySetup=useDisplaySetup();
  const [localOnly,setLocalOnly]=useState(false);
  const [connection,setConnection]=useState(hubConnection);
  const [status,setStatus]=useState('Pair a local hub in Device sync and display setup to connect display screens.'),[running,setRunning]=useState(false),[busy,setBusy]=useState(false),[conflict,setConflict]=useState(false);
  const [observing,setObserving]=useState(false),[receipt,setReceipt]=useState(null),[clock,setClock]=useState(()=>performance.now()),[receivers,setReceivers]=useState({viewers:[],nativeDisplays:null,at:-Infinity});
  const viewers=receivers.viewers;
  const latest=useRef(null),control=useRef(null),sending=useRef(false),active=useRef(true),lastAck=useRef(0),startAttempt=useRef(0);
  const preview=previewSlide ? { ...previewSlide, content:previewSlide.musician_text||previewSlide.content } : null;
  const canControl=!connection||(!busy&&(running||localOnly));
  useLayoutEffect(()=>{onControlChange?.(canControl);},[canControl,onControlChange]);
  useLayoutEffect(()=>{latest.current={frames:linkedDisplayFrames(slide,blank),mainIndex,auxIndex:mainIndex};},[slide,blank,mainIndex]);
  useEffect(()=>{
    active.current=true;
    const changed=event=>{if(event.type==='storage'&&event.key!=='lucent-hub-connection-v1')return;const next=hubConnection();if(control.current&&(!next||next.token!==control.current.connection.token)){stop();setStatus('Hub pairing changed. Go Live again after pairing.');}setConnection(next);};
    window.addEventListener('lucent-hub-settings',changed);window.addEventListener('storage',changed);
    return()=>{active.current=false;window.removeEventListener('lucent-hub-settings',changed);window.removeEventListener('storage',changed);};
  },[]);

  useEffect(()=>{
    if(!connection||busy)return;
    let valid=true,pending=false;
    const observe=async()=>{
      if(pending||control.current)return;pending=true;const attempt=startAttempt.current,sentAt=performance.now();
      try{
        const state=await hubRequest(connection,'live.status');
        if(!valid||control.current||attempt!==startAttempt.current)return;
        const now=performance.now();if(now-sentAt>1500)throw new Error('Program confirmation is delayed.');
        setClock(now);setReceivers({viewers:Array.isArray(state.viewers)?state.viewers.filter(viewer=>viewer&&Number.isFinite(viewer.ageMs)&&viewer.ageMs>=0&&viewer.ageMs<2000):[],nativeDisplays:state.nativeDisplays||null,at:sentAt});
        if(state.active&&state.program){setObserving(true);setReceipt({frames:state.program,at:sentAt,ttl:state.program.remainingMs,mainIndex:null,auxIndex:null});setStatus('Live program on the hub. Browsing here does not change it.');}
        else{setObserving(false);setReceipt(null);if(!busy)setStatus('Network broadcast is off. Start it when you are ready.');}
      }catch{if(valid&&!control.current){setObserving(false);setStatus('Hub confirmation unavailable. The program is unconfirmed until the connection recovers.');}}
      finally{pending=false;}
    };
    observe();const timer=setInterval(observe,500);return()=>{valid=false;clearInterval(timer);};
  },[connection,busy]);
  const stop=()=>{
    const attempt=++startAttempt.current;setBusy(false);onPreparingChange?.(false);const current=control.current;control.current=null;setRunning(false);setStatus('Stopping broadcast…');
    if(current)hubRequest(current.connection,'live.stop',{runId:current.runId}).then(()=>{if(active.current&&!control.current&&startAttempt.current===attempt){setReceipt(null);setStatus('display broadcast stopped. Both feeds are black.');}}).catch(()=>{if(active.current&&startAttempt.current===attempt)setStatus('Stop was not confirmed. Screens expire to black when updates stop.');});
  };
  useEffect(()=>{
    const publish=async()=>{
      const current=control.current;if(!current||sending.current)return;sending.current=true;
      const snapshot=structuredClone(latest.current),sentAt=performance.now();
      try{
        await hubRequest(current.connection,'live.publish',{runId:current.runId,sequence:++current.sequence,...snapshot.frames});
        if(control.current!==current||!active.current)return;
        const now=performance.now();lastAck.current=now;setClock(now);setReceipt({...snapshot,at:sentAt,ttl:4000});
        const state=await hubRequest(current.connection,'live.status');if(control.current!==current||!active.current)return;
        setReceivers({viewers:Array.isArray(state.viewers)?state.viewers.filter(viewer=>viewer&&Number.isFinite(viewer.ageMs)&&viewer.ageMs>=0&&viewer.ageMs<2000):[],nativeDisplays:state.nativeDisplays||null,at:sentAt});setStatus('Hub confirmed the program shown in these monitors.');
      }catch(error){if(control.current===current&&active.current){control.current=null;setRunning(false);setStatus((error.message||'display broadcast failed.')+' Go Live again after recovery.');setConflict(error.status===409);}}
      finally{sending.current=false;}
    };
    const timer=setInterval(publish,400),watch=setInterval(()=>{const now=performance.now();setClock(now);if(control.current&&now-lastAck.current>2000)setStatus('No recent hub acknowledgment. The program is unconfirmed; screens expire to black if updates stop.');},500);
    const leave=()=>stop();window.addEventListener('pagehide',leave);
    return()=>{startAttempt.current++;const current=control.current;control.current=null;if(current)hubRequest(current.connection,'live.stop',{runId:current.runId}).catch(()=>{});clearInterval(timer);clearInterval(watch);window.removeEventListener('pagehide',leave);};
  },[]);
  async function start(takeover=false){
    if(!connection||busy)return;const attempt=++startAttempt.current,runId=localId();
    setLocalOnly(false);setBusy(true);setConflict(false);onPreparingChange?.(true);setStatus('Starting broadcast. Cue controls unlock when the hub is ready.');
    try{
      await onPrepare?.(message=>{if(active.current&&startAttempt.current===attempt)setStatus(message);});if(!active.current||startAttempt.current!==attempt)return;
      await hubRequest(connection,'live.start',{runId,takeover});
      if(!active.current||startAttempt.current!==attempt){hubRequest(connection,'live.stop',{runId}).catch(()=>{});return;}
      setObserving(false);setReceipt(null);control.current={connection,runId,sequence:0};lastAck.current=performance.now();setRunning(true);setStatus('Broadcast ready. Both feeds start black.');
    }catch(error){if(active.current&&startAttempt.current===attempt){setStatus(error.message||'display broadcast could not start.');setConflict(error.status===409);}}
    finally{if(active.current&&startAttempt.current===attempt){setBusy(false);onPreparingChange?.(false);}}
  }
  const expired=!receipt||clock-receipt.at>=(receipt.ttl??4000);
  const onAir=running||observing;
  const confirmed=!expired&&onAir&&receipt&&clock-receipt.at<2000;
  const frame=expired?{content:'',blank:true}:receipt.frames.audience;
  const auxFrame=expired?{content:'',blank:true}:receipt.frames.aux;
  const statusAge=clock-receivers.at;
  const main=presenterDisplayConnections(viewers,receivers.nativeDisplays,'audience',statusAge),third=presenterDisplayConnections(viewers,receivers.nativeDisplays,'aux',statusAge);
  const mainCount=main.ready,auxCount=third.ready;
  const badge=confirmed&&!main.fresh?'UNCONFIRMED':confirmed&&mainCount===0?'CHECK DISPLAYS':busy?'STARTING':!expired&&!confirmed?'UNCONFIRMED':!onAir?'OFF AIR':frame.blank?'BLACK':'LIVE';
  const monitorStatus=confirmed?(main.fresh?`${mainCount} lyric ${mainCount===1?'display':'displays'} connected • hub confirmed`:'Display connection status is out of date • hub confirmed')+(main.nativeReady?' • wireless video is buffered':'')+(main.nativeWaiting?` • ${main.nativeWaiting} wireless ${main.nativeWaiting===1?'output awaits':'outputs await'} receiver confirmation`:main.waiting?` • ${main.waiting} waiting for Start, visibility or a fresh frame`:'')+(viewers.find(viewer=>viewer.error)?.error?' • '+viewers.find(viewer=>viewer.error).error:'')+(observing?' • monitoring':''):!expired?'Last accepted frame • connection unconfirmed':onAir?'Waiting for a fresh confirmed frame':'Go Live to connect the screens.';
  const localMode=()=>{if(localOnly)setLocalOnly(false);else{if(control.current)stop();setLocalOnly(true);}};
  const broadcastControls = <div className="operator-buttons"><button className="operator-button primary" disabled={!connection||busy} onClick={()=>running?stop():start()}>{busy?'Going Live…':running?'End Live':'Go Live'}</button>{connection&&<button className="operator-button" disabled={busy} onClick={localMode}>{localOnly?'Use network displays':'Use local audience'}</button>}{(conflict||observing)&&!localOnly&&<button className="operator-button" disabled={busy} onClick={()=>start(true)}>Take over display outputs</button>}</div>;
  const auxPanel = <section className="operator-aux" aria-label="Three display controls">
      <h2>Optional display 3 • lyrics + chords</h2>

      <p className="operator-muted">Two lyric displays work without a third screen. Keep chords visible here on the controller, or add a chord display. Every connected display follows the same cue.</p>
      <OperatorMonitor title="Display 3 preview • lyrics + chords" label="display 3 preview monitor" musician preview badge="NOT LIVE" frame={{content:preview?.content,style:preview?.style,blank:!preview||preview.type==='blank'}} />
      <p className="operator-cue-text" aria-label="display 3 selected cue">{preview?.content||'Blank slide'}</p>
      {!previewSlide?.musician_text && <p className="operator-muted">This is a non-song slide; an optional chord display repeats its content.</p>}
      <details className="operator-tools"><summary>Connection details</summary><div><p>Counts combine current browser receivers and fresh AirPlay/Google Cast video connections. Wireless video is buffered; connection status does not verify the current cue on a physical screen. Connections made through other screen-mirroring tools may not report status to Lucent. Program monitors show the last hub-accepted frame.</p><p>Display 3 and the optional musician link show the current slide’s lyrics with chords. Preview, upcoming slides and operator notes stay off display feeds.</p></div></details>
    </section>;
  return renderMain?.({displayCount:displaySetup.count||2,paired:Boolean(connection)&&!localOnly,canControl,broadcastControls,status,frame,auxFrame,badge,auxBadge:confirmed&&!third.fresh?'UNCONFIRMED':confirmed&&auxCount===0?'OPTIONAL':busy?'STARTING':!expired&&!confirmed?'UNCONFIRMED':!onAir?'OFF AIR':auxFrame.blank?'BLACK':'LIVE',monitorStatus,auxStatus:confirmed?(third.fresh?(auxCount?`${auxCount} chord ${auxCount===1?'display':'displays'} connected`:'No chord display connected • two lyric displays work on their own'):'Chord display connection status is out of date')+(third.nativeReady?' • wireless video is buffered':'')+(third.waiting?` • ${third.waiting} waiting for receiver confirmation`:''):onAir?'Waiting for connection confirmation':'Network broadcast is off',index:expired?null:receipt.mainIndex,auxPanel}) || auxPanel;
}
