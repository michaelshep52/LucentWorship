import {useCallback,useState} from 'react';
import LocalSlideOutput from './LocalSlideOutput';
export default function OperatorMonitor({ title, frame, badge, status = '', label, preview = false, musician = false }) {
  const [layout,setLayout]=useState({message:''});
  const [media,setMedia]=useState({loading:false,error:''});const changed=useCallback(state=>setMedia(previous=>previous.loading===state.loading&&previous.error===state.error?previous:state),[]);
  const blank = !frame || frame.blank || frame.type === 'blank';
  return <section className={`operator-monitor ${preview ? 'is-cue' : ''}`} aria-label={label || title}>
    <header><h2>{title}</h2><span className={preview ? 'cue-badge' : badge && !['LIVE','BLACK','OFF AIR'].includes(badge) ? 'signal-badge' : blank ? 'black-badge' : 'live-badge'}>{badge || (blank ? 'BLACK' : 'LIVE')}</span></header>
    <div className="operator-monitor-image"><LocalSlideOutput content={frame?.content || ''} appearance={frame?.style} musician={musician} onLayoutState={setLayout} blank={blank} thumbnail playVideo={!preview} onMediaState={changed} />{blank && <span className="operator-black-label">Black screen</span>}</div>
    {!preview && !blank && <p className="operator-program-text">{frame.content}</p>}
    {!blank&&layout.message&&<p role="status" className="operator-monitor-status">{layout.message}</p>}
    {(status||media.error||media.loading) && <p role="status" className="operator-monitor-status">{media.error|| (media.loading?'Loading background on this device…':status)}</p>}
  </section>;
}
