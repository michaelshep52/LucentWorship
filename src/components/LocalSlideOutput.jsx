import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import { normalizeAudienceStyle } from '../lib/audience-style';
import useLocalBackground from './useLocalBackground';
import './slide-effects.css';
import { fitSlideText, LYRIC_FONT, CHART_FONT } from '../lib/slide-text-layout';
import {useMemo} from 'react';
/** Audience text and validated appearance only; missing required media stays black. */
export default function LocalSlideOutput({ content = '', appearance, blank = true, thumbnail = false, animate = true, playVideo = !thumbnail, musician = false, onMediaState = undefined, onLayoutState = undefined }) {
  const scene=useRef(null),[visible,setVisible]=useState(!thumbnail);
  useEffect(()=>{if(!thumbnail||typeof IntersectionObserver==='undefined'){setVisible(true);return;}const observer=new IntersectionObserver(entries=>setVisible(entries.some(entry=>entry.isIntersecting)),{rootMargin:'160px'});if(scene.current)observer.observe(scene.current);return()=>observer.disconnect();},[thumbnail]);
  const style=normalizeAudienceStyle(appearance),reference=!blank&&visible?style.background_media:null,media=useLocalBackground(reference),video=useRef(null),[decoded,setDecoded]=useState(null),[playError,setPlayError]=useState('');
  const hasMedia=Boolean(reference),mediaReady=!hasMedia||Boolean(media.url&&decoded===media.url&&!playError),hidden=blank||!mediaReady;
  const layout=useMemo(()=>fitSlideText(content,{musician,font_px:style.font_px}),[content,musician,style.font_px]);
  useLayoutEffect(()=>{onLayoutState?.(layout);},[layout,onLayoutState]);
  useEffect(()=>{setPlayError('');},[media.url,reference?.id]);
  useLayoutEffect(()=>{onMediaState?.({id:reference?.id||null,ready:mediaReady&&layout.fits,error:media.error||playError||(!layout.fits?layout.message:''),loading:hasMedia&&!mediaReady});},[reference?.id,mediaReady,media.error,playError,hasMedia,onMediaState,layout.fits,layout.message]);
  useEffect(()=>{const el=video.current;if(!el||!Number.isFinite(el.duration)||!el.duration||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;const position=(style.media_time||0)%el.duration;if(Math.abs(el.currentTime-position)>.75)try{el.currentTime=position;}catch{/* The next frame can retry after metadata loads. */}},[style.media_time,media.url,decoded]);
  async function loadedVideo(){if(playVideo&&animate&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches)try{await video.current?.play();}catch{setPlayError('Video playback was blocked. Start the display again or choose a supported video.');return;}setDecoded(media.url);}
  return <div ref={scene} className="lucent-slide-scene absolute inset-0" data-media-state={mediaReady&&layout.fits?'ready':media.error||playError||!layout.fits?'error':'loading'} data-layout-state={layout.fits?'fit':'overflow'} data-font-px={layout.fontPx} style={{backgroundColor:hidden?'#000000':style.background_color,color:style.text_color,containerType:'size'}}>
    {!blank&&hasMedia&&media.url&&(reference.kind==='image'?<img className="lucent-media-background" src={media.url} alt="" onLoad={()=>setDecoded(media.url)} onError={()=>setPlayError('Background image could not be decoded. Reimport it.')} style={{visibility:mediaReady?'visible':'hidden'}}/>:<video key={media.url} ref={video} className="lucent-media-background" src={media.url} muted loop playsInline preload="auto" onLoadedData={loadedVideo} onError={()=>setPlayError('Background video could not be decoded. Convert it to H.264 MP4 or VP8/VP9 WebM.')} style={{visibility:mediaReady?'visible':'hidden'}}/>)}
    {!hidden&&<>{!hasMedia&&style.background_motion&&style.background_motion!=='none'&&<div aria-hidden="true" className={`lucent-motion lucent-motion-${style.background_motion} ${!animate?'is-still':''}`}><i/><i/><i/></div>}<div className="lucent-text-frame"><div className={`lucent-text-safe ${musician?'is-musician':''}`}><p key={`${style.cue_key||content}:${style.transition||'none'}`} className={`lucent-slide-text ${animate&&style.transition?'lucent-enter-'+style.transition:''}`} style={{visibility:layout.fits?'visible':'hidden',whiteSpace:musician?'pre':'pre-wrap',overflowWrap:musician?'normal':'anywhere',textAlign:musician?'left':/** @type {import('react').CSSProperties['textAlign']} */(style.text_align),fontFamily:musician?CHART_FONT:LYRIC_FONT,fontWeight:musician?400:600,fontSize:`${layout.fontPx/12.8}cqw`,lineHeight:layout.lineHeight,width:musician?`${layout.width/12.8}cqw`:'100%',margin:0}}>{layout.text}</p></div></div></>}
  </div>;
}
