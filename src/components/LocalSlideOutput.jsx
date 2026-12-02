import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import { normalizeAudienceStyle } from '../lib/audience-style';
import useLocalBackground from './useLocalBackground';
import './slide-effects.css';
/** Audience text and validated appearance only; missing required media stays black. */
export default function LocalSlideOutput({ content = '', appearance, blank = true, thumbnail = false, animate = true, playVideo = !thumbnail, onMediaState = undefined }) {
  const scene=useRef(null),[visible,setVisible]=useState(!thumbnail);
  useEffect(()=>{if(!thumbnail||typeof IntersectionObserver==='undefined'){setVisible(true);return;}const observer=new IntersectionObserver(entries=>setVisible(entries.some(entry=>entry.isIntersecting)),{rootMargin:'160px'});if(scene.current)observer.observe(scene.current);return()=>observer.disconnect();},[thumbnail]);
  const style=normalizeAudienceStyle(appearance),reference=!blank&&visible?style.background_media:null,media=useLocalBackground(reference),video=useRef(null),[decoded,setDecoded]=useState(null),[playError,setPlayError]=useState('');
  const hasMedia=Boolean(reference),mediaReady=!hasMedia||Boolean(media.url&&decoded===media.url&&!playError),hidden=blank||!mediaReady;
  useEffect(()=>{setPlayError('');},[media.url,reference?.id]);
  useLayoutEffect(()=>{onMediaState?.({id:reference?.id||null,ready:mediaReady,error:media.error||playError,loading:hasMedia&&!mediaReady});},[reference?.id,mediaReady,media.error,playError,hasMedia,onMediaState]);
  useEffect(()=>{const el=video.current;if(!el||!Number.isFinite(el.duration)||!el.duration||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;const position=(style.media_time||0)%el.duration;if(Math.abs(el.currentTime-position)>.75)try{el.currentTime=position;}catch{/* The next frame can retry after metadata loads. */}},[style.media_time,media.url,decoded]);
  async function loadedVideo(){if(playVideo&&animate&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches)try{await video.current?.play();}catch{setPlayError('Video playback was blocked. Start the display again or choose a supported video.');return;}setDecoded(media.url);}
  return <div ref={scene} className="lucent-slide-scene absolute inset-0 flex items-center p-[5%]" data-media-state={mediaReady?'ready':media.error||playError?'error':'loading'} style={{backgroundColor:hidden?'#000000':style.background_color,color:style.text_color,containerType:'inline-size'}}>
    {!blank&&hasMedia&&media.url&&(reference.kind==='image'?<img className="lucent-media-background" src={media.url} alt="" onLoad={()=>setDecoded(media.url)} onError={()=>setPlayError('Background image could not be decoded. Reimport it.')} style={{visibility:mediaReady?'visible':'hidden'}}/>:<video key={media.url} ref={video} className="lucent-media-background" src={media.url} muted loop playsInline preload="auto" onLoadedData={loadedVideo} onError={()=>setPlayError('Background video could not be decoded. Convert it to H.264 MP4 or VP8/VP9 WebM.')} style={{visibility:mediaReady?'visible':'hidden'}}/>)}
    {!hidden&&<>{!hasMedia&&style.background_motion&&style.background_motion!=='none'&&<div aria-hidden="true" className={`lucent-motion lucent-motion-${style.background_motion} ${!animate?'is-still':''}`}><i/><i/><i/></div>}<p key={`${style.cue_key||content}:${style.transition||'none'}`} className={`lucent-slide-text w-full whitespace-pre-wrap leading-snug ${animate&&style.transition?'lucent-enter-'+style.transition:''}`} style={{textAlign:/** @type {import('react').CSSProperties['textAlign']} */(style.text_align),fontSize:`clamp(${thumbnail?2:12}px, ${style.font_px/12.8}cqw, ${style.font_px*2}px)`}}>{content}</p></>}
  </div>;
}
