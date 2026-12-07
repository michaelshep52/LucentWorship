import {useMemo,useState} from 'react';
import {createPortal} from 'react-dom';
import LocalSlideOutput from './LocalSlideOutput';
import ContentPickerDialog from './ContentPickerDialog';
import {buildSongRehearsal,parseSectionOrder} from '../lib/local-library/song-presentation';
import {fitSlideText} from '../lib/slide-text-layout';
import {useLocalAppearance} from '../lib/local-appearance';
import './song-preview.css';

export default function SongSlidePreview({document: song,label='Song output preview'}) {
  const [selected,setSelected]=useState(0),[full,setFull]=useState(''),[theme]=useLocalAppearance();
  const run=useMemo(()=>{try{return {...buildSongRehearsal(song,parseSectionOrder(song.lucent_rehearsal_order||'',song.sections.length)),error:''};}catch(error){return {slides:[],error:error.message};}},[song]);
  const index=Math.min(selected,Math.max(0,run.slides.length-1)),slide=run.slides[index];
  const lyricLayout=slide?fitSlideText(slide.content,{font_px:slide.style?.font_px||48}):null;
  const issueFor=page=>{if(page.type==='blank')return '';const lyric=fitSlideText(page.content,{font_px:page.style?.font_px||48}),chart=page.musician_text?fitSlideText(page.musician_text,{musician:true,font_px:page.style?.font_px||48}):null;return !lyric.fits||chart&&!chart.fits?'Needs edit':lyric.dense||chart?.dense?'Dense page':'';};
  const chordLayout=slide?fitSlideText(slide.musician_text||'',{musician:true,font_px:slide.style?.font_px||48}):null;
  if(run.error)return <p role="status" className="composer-error">Preview needs attention: {run.error}</p>;
  return <section className="song-output-preview" aria-label={label}>
    <header><div><span className="composer-eyebrow">THE LIVE RESULT</span><h3>Slides &amp; musician chart</h3></div><span className="composer-count">{run.slides.length} {run.slides.length===1?'cue':'cues'}</span></header>
    <div className="song-output-thumbnails" aria-label="Imported slide thumbnails">{run.slides.map((page,i)=><button type="button" key={page.id} className="song-output-thumbnail" aria-label={`Preview imported cue ${i+1}`} aria-pressed={i===index} onClick={()=>setSelected(i)}><div><LocalSlideOutput content={page.content} appearance={page.style} blank={page.type==='blank'} thumbnail animate={false}/></div><span>{i+1} · {page.section_label}{issueFor(page)&&<small className="song-thumbnail-warning">{issueFor(page)}</small>}</span></button>)}</div>
    {slide&&<><div className="song-output-stage-heading"><strong>Audience · cue {index+1}</strong><button type="button" className="composer-button" onClick={()=>setFull('audience')}>Full-size audience preview</button></div><div className="song-output-stage" aria-label="Selected audience preview"><LocalSlideOutput content={slide.content} appearance={slide.style} blank={slide.type==='blank'} thumbnail animate={false}/></div>
      {lyricLayout?.message&&<p role="status" className="song-layout-warning">{lyricLayout.message}</p>}
      <div className="song-output-stage-heading"><strong>Musician chart · same cue</strong><button type="button" className="composer-button" onClick={()=>setFull('musician')}>Full-size musician preview</button></div><div className="song-output-stage song-musician-stage" aria-label="Selected musician preview"><LocalSlideOutput content={slide.musician_text||''} appearance={slide.style} musician blank={slide.type==='blank'||!slide.musician_text} thumbnail animate={false}/></div>
      {chordLayout?.message&&<p role="status" className="song-layout-warning">{chordLayout.message}</p>}
      {!slide.musician_text&&slide.type!=='blank'&&<p className="composer-muted">This cue can show audience lyrics. Its chord output stays blank until a chart is linked. The source chart remains editable.</p>}
      {full&&createPortal(<div className="local-app song-full-preview" data-theme={theme}><ContentPickerDialog title={`${full==='musician'?'Musician':'Audience'} preview · cue ${index+1}`} eyebrow="PREVIEW ONLY · SAME LIVE RENDERER" onClose={()=>setFull('')}><div className="song-full-preview-stage" aria-label={full==='musician'?'Full-size musician slide':'Full-size audience slide'}><LocalSlideOutput musician={full==='musician'} content={full==='musician'?slide.musician_text||'':slide.content} appearance={slide.style} blank={slide.type==='blank'} animate={false}/></div>{lyricLayout?.message&&<p className="song-layout-warning">{lyricLayout.message}</p>}</ContentPickerDialog></div>,document.body)}
    </>}
  </section>;
}
