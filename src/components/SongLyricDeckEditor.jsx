import SongPageSplit from './SongPageSplit';
export default function SongLyricDeckEditor({ deck, onChange, inputClass, buttonClass }) {
  function edit(index, field, value) {
    onChange({ ...deck, slides: deck.slides.map((slide, i) => i === index ? { ...slide, [field]: value } : slide) });
  }
  return <section className="song-lyric-deck-editor space-y-4" aria-label="Song lyric deck">
    <h3>Lyric slides · shown live in this order</h3>
    <p>These pages keep your manual slide divisions. The full source chord chart below stays editable. Review the matching chords for every lyric cue.</p>
    {deck.slides.map((slide, index) => <section key={index} className="rounded border border-slate-700 p-3 space-y-2">
      <label className="block">Lyric slide {index + 1} label
        <input className={inputClass} maxLength={200} value={slide.label} onChange={event => edit(index, 'label', event.target.value)}/>
      </label>
      {slide.blank ? <><p>Blank cue · every output stays blank for this page.</p><button type="button" className={buttonClass} aria-label={`Add lyrics to blank slide ${index+1}`} onClick={()=>onChange({...deck,slides:deck.slides.map((s,i)=>i===index?{...s,blank:false,lyrics:'',musician_text:''}:s)})}>Add lyrics to this page</button></> : <>
        <label className="block">Lyrics for slide {index + 1}
          <textarea aria-label={`Lyrics for slide ${index + 1}`} className={inputClass} rows={4} maxLength={2000} value={slide.lyrics} onChange={event => edit(index, 'lyrics', event.target.value)}/>
        </label>
        <label className="block">Lyrics + chords for slide {index + 1}
          <textarea aria-label={`Lyrics + chords for slide ${index + 1}`} className={inputClass + ' song-import-monospace'} rows={4} maxLength={2000} value={slide.musician_text} onChange={event => edit(index, 'musician_text', event.target.value)}/>
        </label>
      <SongPageSplit text={slide.lyrics} onSplit={parts=>onChange({...deck,slides:deck.slides.flatMap((s,i)=>i===index?parts.map((lyrics,part)=>({...s,label:`${s.label} · ${part+1}`,lyrics,musician_text:''})):[s])})}/></>}
    </section>)}
    <button type="button" className={buttonClass} onClick={() => onChange(null)}>Use chord-chart pages instead</button>
    <p>Save this change to remove the attached lyric deck; the source chord chart will supply the presentation again.</p>
  </section>;
}
