import {useState} from 'react';
import ContentPickerDialog from './ContentPickerDialog';
import LocalSlideOutput from './LocalSlideOutput';
import {MOTIONS,MOTION_PALETTES,motionBackground} from '../lib/motion-catalog';
import './stock-content.css';
/** @param {{style?:any,onChoose:(value:any)=>void,onClose:()=>void}} props */
export default function MotionChooser({style={},onChoose,onClose}){
 const[palette,setPalette]=useState(style.background_palette||'violet'),[motion,setMotion]=useState(style.background_motion==='none'?'aurora':style.background_motion||'aurora');
 const selected=motionBackground(`${palette}-${MOTIONS.some(item=>item.id===motion)?motion:'aurora'}`);
 return <ContentPickerDialog title="Moving backgrounds" eyebrow="72 INCLUDED LOOKS · ALWAYS AVAILABLE OFFLINE" onClose={onClose}><section className="stock-content"><div className="stock-motion-preview"><LocalSlideOutput blank={false} content={'Your words.\nA little more atmosphere.'} appearance={selected}/></div><h3>Choose a color palette</h3><div className="stock-palettes">{MOTION_PALETTES.map(item=><button key={item.id} className="composer-button" aria-label={`Palette ${item.name}`} aria-pressed={palette===item.id} onClick={()=>setPalette(item.id)}><i style={{background:`linear-gradient(120deg,${item.colors.join(',')})`}}/>{item.name}</button>)}</div><h3>Choose a motion</h3><div className="stock-motion-types">{MOTIONS.map(item=><button key={item.id} className="composer-button" aria-pressed={motion===item.id} onClick={()=>setMotion(item.id)}>{item.name}</button>)}</div><p>Native animation with readable contrast. Nothing to download. Your device’s Reduce Motion setting is respected.</p><div className="composer-actions"><button className="composer-button composer-save" onClick={()=>onChoose(selected)}>Use this moving background</button><button className="composer-button" onClick={onClose}>Cancel</button></div></section></ContentPickerDialog>;
}
