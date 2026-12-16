import {startNativeCastEncoder} from '../lib/native-cast-encoder';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { hubRequest, normalizeHubURL } from '../lib/hub-client';
import { localId } from '../lib/local-id';
import { normalizeAudienceStyle } from '../lib/audience-style';
import LocalSlideOutput from '../components/LocalSlideOutput';
function readSession(key){try{return sessionStorage.getItem(key);}catch{return null;}}
function storeSession(key,value){try{sessionStorage.setItem(key,value);}catch{/* A receiver can run from its read-only URL without persistent storage. */}}
export default function LocalDisplay(){
 const videoEncoder=/** @type {any} */(window).lucentDesktop?.isVideoEncoder===true;
 const hash=new URLSearchParams(window.location.hash.slice(1));
 const [key,setKey]=useState(()=>hash.get('key')||''),[code,setCode]=useState(''),[joining,setJoining]=useState(false);
 const [display,setDisplay]=useState({content:'',blank:true,style:normalizeAudienceStyle(),sequence:-1,epoch:null,runId:null,role:'audience'}),[status,setStatus]=useState('Waiting for the local hub.'),[armed,setArmed]=useState(()=>readSession('lucent-tv-armed')==='yes'||hash.get('start')==='1');
 const [mediaState,setMediaState]=useState({id:null,ready:true,error:''});const mediaChanged=useCallback(state=>setMediaState(previous=>previous.id===state.id&&previous.ready===state.ready&&previous.error===state.error?previous:state),[]);
 useEffect(()=>{const bridge=/** @type {any} */(window).lucentDesktop?.castEncoder;const controller=new AbortController();let close,active=true;if(bridge)startNativeCastEncoder(bridge,controller.signal).then(stop=>{if(active)close=stop;else stop();});return()=>{active=false;controller.abort();close?.();};},[]);
 const validKey=/^[a-f0-9]{64}$/.test(key);
 const mediaError=useRef('');useLayoutEffect(()=>{mediaError.current=mediaState.error;},[mediaState.error]);
 const root=useRef(null),rendered=useRef(null),ready=useRef(armed),active=useRef(true);
 useLayoutEffect(()=>{rendered.current={sequence:display.sequence,epoch:display.epoch,runId:display.runId};ready.current=armed&&mediaState.ready&&(!display.style.background_media||mediaState.id===display.style.background_media.id);},[display,armed,mediaState]);
 useEffect(()=>{active.current=true;return()=>{active.current=false;};},[]);
 async function join(event){
  event.preventDefault();if(joining)return;setJoining(true);
  try{const reply=await hubRequest({url:window.location.origin,token:''},'display.pair',{code});if(!active.current)return;const target=new URL(window.location.href);target.hash=new URLSearchParams({key:reply.token,start:'1'}).toString();window.history.replaceState(null,'',target);setKey(reply.token);setArmed(true);setCode('');setStatus('Display joined. Waiting for the operator to Go Live.');}
  catch(error){if(active.current)setStatus(error.message||'Could not join. Check the code and hub address.');}
  finally{if(active.current)setJoining(false);}
 }
 useEffect(()=>{
  if(!/^[a-f0-9]{64}$/.test(key)){setStatus('Enter a display code from the operator. Display codes provide read-only access.');return;}
  let valid=true,busy=false,last=0,runId=null,epoch=null,sequence=-1;
  const hash=new URLSearchParams(window.location.hash.slice(1));
  let url;try{url=normalizeHubURL(hash.get('hub')||window.location.origin);}catch{setStatus('Invalid display hub address. Ask the operator for a new display link.');return;}
  let viewerId=readSession('lucent-tv-viewer-id');if(!viewerId){viewerId=localId();storeSession('lucent-tv-viewer-id',viewerId);}
  const black=()=>{if(valid)setDisplay({content:'',blank:true,style:normalizeAudienceStyle(),sequence:-1,epoch:null,runId:null,role:'audience'});};
  const poll=async()=>{
   if(busy||document.hidden&&!videoEncoder)return;busy=true;const started=performance.now();
   try{
    const frame=await hubRequest({url,token:key},'display.read',{viewerId,...rendered.current,ready:ready.current,error:mediaError.current,visible:!document.hidden});if(!valid)return;
    const now=performance.now();if(now<started||now-started>1500){black();return;}
    if(!frame||!['audience','aux','musician'].includes(frame.role)||typeof frame.content!=='string'||frame.content.length>2000||typeof frame.blank!=='boolean'||!Number.isSafeInteger(frame.sequence))throw new Error('Unsupported display frame.');
    document.title=frame.role==='audience'?'Lucent — Lyrics display':'Lucent — Lyrics + chords display';
    const style=normalizeAudienceStyle(frame.style);
    if(epoch===frame.epoch&&runId===frame.runId&&frame.sequence<sequence)return;
    epoch=frame.epoch;runId=frame.runId;sequence=frame.sequence;last=now;
    setDisplay({content:frame.content,blank:frame.blank,style,sequence,epoch,runId,role:frame.role});setStatus(frame.runId?'Connected to '+(frame.role==='audience'?'lyrics':'lyrics + chords')+'.':'Waiting for the operator to Go Live.');
   }catch{black();if(valid)setStatus('Hub unavailable or display link revoked. Output is black; reconnect to the hub or ask for a new link.');}
   finally{busy=false;}
  };
  const visibility=()=>{black();last=0;if(!document.hidden||videoEncoder)poll();};
  poll();const timer=setInterval(poll,200);const watchdog=setInterval(()=>{const now=performance.now();if(!last||now<last||now-last>2000)black();},250);
  document.addEventListener('visibilitychange',visibility);window.addEventListener('pagehide',black);
  return()=>{valid=false;clearInterval(timer);clearInterval(watchdog);document.removeEventListener('visibilitychange',visibility);window.removeEventListener('pagehide',black);};
 },[key,videoEncoder]);
 async function start(){setArmed(true);storeSession('lucent-tv-armed','yes');try{await root.current.requestFullscreen();}catch{/* Browser fullscreen may require its own menu; display still works. */}}
 return <main ref={root} className="fixed inset-0 bg-black text-white" aria-label="Lucent display output"><div aria-label="display program" className="absolute inset-0"><LocalSlideOutput content={display.content} appearance={display.style} musician={display.role==='aux'||display.role==='musician'} blank={!armed||display.blank} onMediaState={mediaChanged}/></div>{!validKey?<form onSubmit={join} className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-black p-8 text-center"><h1 className="text-2xl">Join a Lucent display</h1><p>Use the code for lyrics or lyrics + chords from your operator.</p><label>Display code<input aria-label="Display code" autoComplete="off" maxLength={10} className="block rounded border bg-slate-900 p-3 text-center uppercase" value={code} onChange={event=>setCode(event.target.value.toUpperCase())}/></label><button disabled={joining||code.trim().length!==10} className="rounded border px-5 py-3">{joining?'Joining…':'Join display'}</button><p role="status">{status}</p><p>Keep this browser visible and on the same local network as the hub.</p></form>:!armed&&<section className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-black p-8 text-center"><h1>Lucent display screen</h1><p>{status}</p><button className="rounded border px-5 py-3" onClick={start}>Start display screen</button><p className="text-sm text-slate-400">Fullscreen availability depends on this browser. The screen link is read-only.</p></section>}</main>;
}
