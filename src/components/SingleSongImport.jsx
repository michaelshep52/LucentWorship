import {serviceDateTitle} from '../lib/service-date';
import {datedServiceDocument} from '../lib/library-preparation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { FileMusic, Presentation, Upload } from 'lucide-react';
import ContentPickerDialog from './ContentPickerDialog';
import { inspectSongExportFile } from '../lib/song-export-file';
import SongSlidePreview from './SongSlidePreview';
import SongAppearance from './SongAppearance';
import SongPageSplit from './SongPageSplit';
import {defaultSongStyle,cleanImportedLyrics} from '../lib/slide-text-layout';
import { stripChordsFromLyrics } from '../lib/song-import';
import { chartPageChoices, importedChartDocument, importedTitleKey, matchDeckChords, mergeSongExportImport } from '../lib/local-library/song-export-import';
import { localId } from '../lib/local-id';
import './song-import.css';

export default function SingleSongImport({ library, currentRecord = null, onClose, onSaved, onBusy = (_value) => {}, onFailure = (_message) => {}, onDuplicate = (_row) => {}, onBulk = null, initialFile = null, initialTargetId = null }) {
  const [kind, setKind] = useState(initialFile?.name.toLowerCase().endsWith('.pptx')?'deck':initialFile?'chart':''), [preview, setPreview] = useState(null), [error, setError] = useState('');
  const [rows, setRows] = useState([]), [busy, setBusy] = useState(false), [title, setTitle] = useState('');
  const [chartText, setChartText] = useState(''), [slides, setSlides] = useState([]), [tableMode, setTableMode] = useState('');
  const [lyricEdits, setLyricEdits] = useState({});
  const [destination, setDestination] = useState(''), [targetId, setTargetId] = useState(''), [search, setSearch] = useState('');
  const [replace, setReplace] = useState(false), [reviewed, setReviewed] = useState(false);
  const [appearance,setAppearance]=useState(null);
  const operation = useRef(false);
  useEffect(()=>{if(initialFile)loadFile(initialFile);},[]);
  useEffect(() => { let active = true; library.list('songs').then(value => { if (active) setRows(value); }).catch(reason => { if (active) setError(reason.message); }); return () => { active = false; }; }, [library]);
  const activeRows = rows.filter(row => !row.deleted), matches = activeRows.filter(row => importedTitleKey(row.document.title) === importedTitleKey(title));
  const target = destination === 'link' ? activeRows.find(row => row.id === targetId) : null;
  const choices = useMemo(() => chartPageChoices(target?.document), [target]);
  const effectiveSlides = useMemo(() => matchDeckChords(slides, target?.document), [slides, target]);
  const chart = useMemo(() => { if (!preview || kind !== 'chart') return { document: null, error: '' }; try { return { document: importedChartDocument(chartText, title, preview.fileName), error: '' }; } catch (reason) { return { document: null, error: reason.message }; } }, [chartText, title, preview, kind]);
  const previewStyle=appearance||target?.document.background_style||defaultSongStyle();
  const effectiveChart = chart.document ? { ...chart.document, background_style:previewStyle, sections: chart.document.sections.map((section, index) => ({ ...section, lyrics: Object.hasOwn(lyricEdits, index) ? stripChordsFromLyrics(lyricEdits[index]) : section.lyrics })) } : null;
  const occupied = Boolean(target && (kind === 'deck' ? target.document.lyric_deck : target.document.sections?.some(section => section.lyrics?.trim() || section.musician_text?.trim())));
  const warnings = preview?.warnings || [], slideWarnings = slides.some(slide => slide.warnings?.length), needsReview = warnings.length || slideWarnings;

  function lock(value) { operation.current = value; setBusy(value); onBusy(value); }
  function upload(event) {const file=event.target.files?.[0];event.target.value='';loadFile(file);}
  async function loadFile(file) {
    if (!file || operation.current) return;
    lock(true); setError(''); setPreview(null); setReplace(false); setReviewed(false); setTableMode(''); setLyricEdits({});
    try {
      const result = await inspectSongExportFile(file);
      if (result.kind !== (initialFile?.name.toLowerCase().endsWith('.pptx')?'deck':initialFile?'chart':kind)) throw Error('This file belongs to the other import option. Choose the matching import option first.');
      const latest = await library.list('songs');
      setRows(latest); setPreview(result); setTitle(result.title); setChartText(result.chartText || ''); setSlides(result.slides || []); setTargetId(initialTargetId||''); setSearch(result.title);
      setDestination(initialTargetId?'link':latest.some(row => !row.deleted && importedTitleKey(row.document.title) === importedTitleKey(result.title)) ? '' : 'new');
    } catch (reason) { setError(`${file.name}: ${reason.message || 'The file could not be read.'}`);onFailure(reason.message); }
    finally { lock(false); }
  }
  function updateSlide(index, change) { setSlides(value => value.map((slide, i) => i === index ? { ...slide, ...change } : slide)); setReviewed(false); }
  function chooseTarget(row) { setDestination('link'); setTargetId(row.id); setReplace(false); setReviewed(false); }
  async function save() {
    if (operation.current) return;
    setError('');
    try {
      if (!preview) throw Error('Choose an export to preview first.');
      if (needsReview && !reviewed) throw Error('Review the import warnings and confirm the preview before saving.');
      if (preview.tableTexts && !tableMode) throw Error('Choose how the table cells should read before saving.');
      if (!destination || (matches.length && destination === 'new')) throw Error('This title matches a saved song. Link to it, create a copy or cancel.');
      if (destination === 'link' && !target) throw Error('Choose a saved song to link this import.');
      if (kind === 'chart' && chart.error) throw Error(chart.error);
      lock(true);
      const latest = await library.list('songs');
      if (destination === 'new' && latest.some(row => !row.deleted && importedTitleKey(row.document.title) === importedTitleKey(title))) {
        setRows(latest); setDestination(''); throw Error('A song with this name was saved while you were reviewing. Link to it, create a copy or cancel.');
      }
      const document = mergeSongExportImport({ kind, title: destination === 'copy' ? `${title.slice(0, 180)} (imported copy)` : title, chart: effectiveChart, slides: effectiveSlides, existing: target, replace, appearance,source:preview.source });
      if(serviceDateTitle(title)){const id=localId();const service=datedServiceDocument({id,revision:1,document},{motion:true,archiveSource:false});const row=await library.save('setlists',localId(),service,{expectedRevision:0,...(preview.source?{uniqueImportHash:preview.source.sha256}:{})});await onSaved(row);return;}
      const row = await library.save('songs', target?.id || localId(), document, { expectedRevision: target?.revision ?? 0, ...(initialFile&&preview.source?{uniqueImportHash:preview.source.sha256}:{}) });
      await onSaved(row);
    } catch (reason) { if(initialFile&&reason.name==='DuplicateImportError'){onDuplicate(reason.record);return;}setError(`${preview?.fileName || 'Import'}: ${reason.message || 'Saving failed. Your preview is retained; try again.'}`);onFailure(reason.message); }
    finally { lock(false); }
  }

  const previewSong=kind==='chart'?effectiveChart:{title:title||'Imported song',sections:target?.document.sections||[{lyrics:'',musician_text:''}],background_style:previewStyle,lyric_deck:{schemaVersion:1,slides:effectiveSlides.filter(slide=>slide.decision==='blank'||(slide.decision==='include'&&slide.lyrics.trim())).map(slide=>({label:slide.label,lyrics:slide.decision==='blank'?'':stripChordsFromLyrics(slide.lyrics),musician_text:slide.musician_text||'',blank:slide.decision==='blank'}))}};
  return <ContentPickerDialog title="Import a song" eyebrow="GOOGLE EXPORTS · SAVED LOCALLY" locked={busy} onClose={onClose}><div className="song-import">
    <p>Bring your existing music into Lucent. Files stay on this device, remain editable and work offline. No Google sign-in is required.</p>
    {initialFile&&<button className="composer-button" disabled={busy} onClick={onClose}>Back to review queue</button>}
    {onBulk&&<button className="composer-button composer-ai" disabled={busy} onClick={onBulk}>Import several files</button>}
    {!initialFile&&<div className="song-import-paths">{[['chart', 'Chord chart from Google Docs', FileMusic], ['deck', 'Lyric deck from Google Slides', Presentation]].map(([value, label, Icon]) => <button key={String(value)} className="composer-button" aria-pressed={kind === value} disabled={busy} onClick={() => { setKind(String(value)); setPreview(null); setError(''); }}><Icon size={22}/><strong>{String(label)}</strong><small>{value === 'chart' ? 'Lyrics and aligned chords · Word or text' : 'Editable lyrics · PowerPoint slide order'}</small></button>)}</div>}
    {kind && !initialFile && <details className="song-import-source" open={!preview}><summary>{preview?`Source: ${preview.fileName} · change file`:'Choose a downloaded export'}</summary><section className="song-import-upload"><h3>{kind === 'chart' ? 'Download your chart from Google Docs' : 'Download your deck from Google Slides'}</h3><p>In Google {kind === 'chart' ? 'Docs' : 'Slides'}, choose <b>File → Download → {kind === 'chart' ? 'Microsoft Word (.docx)' : 'Microsoft PowerPoint (.pptx)'}</b>. Then choose the downloaded file below.</p><label className="composer-button"><Upload size={16}/>{busy ? 'Inspecting…' : 'Choose export file'}<input type="file" aria-label={kind === 'chart' ? 'Choose chord chart export' : 'Choose lyric deck export'} accept={kind === 'chart' ? '.docx,.txt,.cho,.chordpro,.crd,.pro,.usr,.xml,.pro6,.pro5' : '.pptx'} disabled={busy} onChange={upload}/></label><small>20 MiB per Office export; 64 MiB expanded. Import one file at a time. Direct Google picking needs an app sign-in setup and is not configured; keep private documents private.</small></section></details>}
    {error && <p role="alert" className="composer-error">{error}</p>}
    {preview && <>
      <header className="song-import-file"><h3>Preview · {preview.fileName}</h3><span>Nothing is saved until you confirm.</span></header>
      <label>Song title<input className="composer-input" maxLength={200} value={title} disabled={busy} onChange={event => { setTitle(event.target.value); setReviewed(false); }}/></label>
      <SongAppearance style={previewStyle} onChange={style=>{setAppearance(style);setReviewed(false);}} disabled={busy}/>{previewSong&&<SongSlidePreview document={previewSong} label="Import live output preview"/>}
      <section aria-label="Import warnings" className="song-import-warnings"><h4>Review before saving</h4><ul>{warnings.map((warning, i) => <li key={i}>{warning}</li>)}</ul></section>
      {kind === 'chart' && <>
        {preview.tableTexts && <label>Table reading order<select aria-label="Table reading order" className="composer-input" value={tableMode} disabled={busy} onChange={event => { setTableMode(event.target.value); if (event.target.value) setChartText(preview.tableTexts[event.target.value]); setReviewed(false); setLyricEdits({}); }}><option value="">Choose a layout…</option><option value="rows">Each row, one cell after the other</option><option value="columns">Read down the first column, then the next</option><option value="aligned">Keep cells side by side in monospaced columns</option></select></label>}
        <label>Editable chord chart<textarea aria-label="Editable chord chart" className="composer-input song-import-monospace" rows={12} value={chartText} maxLength={250000} disabled={busy} onChange={event => { setChartText(event.target.value); setReviewed(false); setLyricEdits({}); }}/></label>
        <p className="composer-muted">Adjust spacing and section headings here. The left preview contains audience lyrics only; the right preserves your chart. Long sections may need smaller sections or matching chord pages before going live.</p>
        {chart.error && <p role="alert" className="composer-error">{chart.error}</p>}
        <div className="song-import-chart-pages">{effectiveChart?.sections.map((section, index) => <article key={index}><h4>{section.label}</h4><label>Audience lyrics for section {index + 1}<textarea aria-label={`Audience lyrics for section ${index + 1}`} className="composer-input" rows={4} maxLength={2000} disabled={busy} value={Object.hasOwn(lyricEdits, index) ? lyricEdits[index] : section.lyrics} onChange={event => { setLyricEdits(value => ({ ...value, [index]: event.target.value })); setReviewed(false); }}/></label><p className="composer-muted">Correct any unusual chord notation or non-lyric text here without changing the full chart. Editing the chart above regenerates these lyrics.</p><strong>Full musician chart · {section.label}</strong><pre className="song-import-text">{section.musician_text}</pre></article>)}</div>
      </>}
      <section className="song-import-destination" aria-label="Import destination"><h3>Save to your song library</h3>{matches.length > 0 && <p>A saved song has this name. Choose explicitly; your existing song will not be overwritten by default.</p>}<div className="composer-actions"><button className="composer-button" aria-pressed={destination === (matches.length ? 'copy' : 'new')} disabled={busy} onClick={() => { setDestination(matches.length ? 'copy' : 'new'); setTargetId(''); setReplace(false); }}>{matches.length ? 'Create a copy' : 'Create a new song'}</button><button className="composer-button" aria-pressed={destination === 'link'} disabled={busy} onClick={() => setDestination('link')}>Link to an existing song</button></div>
        {destination === 'link' && <><label>Find a saved song<input className="composer-input" type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Search song titles"/></label>{currentRecord && <button className="composer-button" disabled={busy} onClick={() => chooseTarget(activeRows.find(row => row.id === currentRecord.id) || currentRecord)}>Use current song · {currentRecord.document.title}</button>}<div className="song-import-matches">{activeRows.filter(row => importedTitleKey(row.document.title).includes(importedTitleKey(search))).slice(0, 20).map(row => <button key={row.id} className="composer-button" disabled={busy} aria-pressed={targetId === row.id} onClick={() => chooseTarget(row)}><strong>{row.document.title}</strong><small>{row.document.artist || 'Saved on this device'}</small></button>)}</div>{target && <p role="status">Linking to “{target.document.title}”. {kind === 'deck' ? 'Its full chord chart, background and metadata stay intact.' : 'Its attached lyric deck stays intact.'}</p>}</>}
        {occupied && <label className="song-import-check"><input type="checkbox" checked={replace} disabled={busy} onChange={event => setReplace(event.target.checked)}/>I explicitly want to replace this song’s existing {kind === 'chart' ? 'chord chart and chart lyrics' : 'lyric deck'}. Save a backup first if you need the old version.</label>}
      </section>
      {kind === 'deck' && <section aria-label="Imported lyric slides" className="song-import-slides"><h3>{slides.length} slides · original order</h3><p>Choose what happens to every slide. Matching chart pages fill in automatically; review or adjust the chords for each cue. Unmatched pages can show audience lyrics; their chord cues stay blank until linked.</p>{effectiveSlides.map((slide, index) => <article key={index} aria-label={`Import slide ${index + 1}`}><header><h4>Slide {slide.number}</h4><select className="composer-input" aria-label={`Slide ${index + 1} action`} disabled={busy} value={slide.decision} onChange={event => updateSlide(index, { decision: event.target.value })}><option value="">Choose an action…</option><option value="include">Include editable lyrics</option><option value="blank">Keep as a blank cue</option><option value="skip">Skip this slide</option></select></header>{slide.warnings.length > 0 && <ul className="song-import-warnings">{slide.warnings.map((warning, i) => <li key={i}>{warning}</li>)}</ul>}
        {slide.blocks.length > 1 && <fieldset className="song-import-blocks"><legend>Text boxes to include · document order</legend>{slide.blocks.map((block, blockIndex) => <label className="song-import-check" key={block.id}><input type="checkbox" checked={block.selected} disabled={busy} onChange={event => { const blocks = slide.blocks.map((b, i) => i === blockIndex ? { ...b, selected: event.target.checked } : b); updateSlide(index, { blocks, lyrics: cleanImportedLyrics(stripChordsFromLyrics(blocks.filter(b => b.selected).map(b => b.text).join('\n'))) }); }}/><span>{block.text}</span></label>)}</fieldset>}
        {slide.decision === 'include' && <><label>Lyrics for slide {index + 1}<textarea aria-label={`Lyrics for slide ${index + 1}`} className="composer-input" maxLength={2000} rows={4} disabled={busy} value={slide.lyrics} onChange={event => updateSlide(index, { lyrics: event.target.value })}/></label>{choices.length > 0 && <label>Chart page for slide {index + 1}<select aria-label={`Chart page for slide ${index + 1}`} className="composer-input" disabled={busy} value="" onChange={event => { if (event.target.value !== '') updateSlide(index, { musician_text: choices[Number(event.target.value)].musician_text }); }}><option value="">Choose a chart page to copy…</option>{choices.map((choice, i) => <option value={i} key={i}>{choice.label}</option>)}</select></label>}<label>Lyrics + chords for slide {index + 1}<textarea aria-label={`Lyrics + chords for slide ${index + 1}`} className="composer-input song-import-monospace" maxLength={2000} rows={4} disabled={busy} value={slide.musician_text} onChange={event => updateSlide(index, { musician_text: event.target.value })}/></label>{!slide.musician_text.trim() && <p className="composer-muted">No exact chord match. Select a chart page or add chords here when ready; the chord cue stays blank until linked.</p>}</>}
        {slide.decision==='include'&&<SongPageSplit disabled={busy} text={slide.lyrics} onSplit={parts=>{setSlides(value=>value.flatMap((s,i)=>i===index?parts.map((lyrics,part)=>({...s,label:`${s.label} · ${part+1}`,lyrics,musician_text:'',blocks:[],warnings:[...s.warnings,'Split confirmed by operator. Match chords to each new page.']})):[s]).map((s,i)=>({...s,number:i+1})));setReviewed(false);}}/>}{slide.decision === 'skip' && <p>This slide will be skipped by your explicit choice.</p>}
      </article>)}</section>}
      <footer className="song-import-actions">{needsReview > 0 && <label className="song-import-check"><input type="checkbox" checked={reviewed} disabled={busy} onChange={event => setReviewed(event.target.checked)}/>I reviewed the warnings, audience lyrics and chord alignment.</label>}<div className="composer-actions"><button className="composer-button" disabled={busy} onClick={onClose}>Cancel import</button><button className="composer-button composer-save" disabled={busy || !destination || (matches.length > 0 && destination === 'new') || (destination === 'link' && !target) || (occupied && !replace) || (Boolean(needsReview) && !reviewed)} onClick={save}>{busy ? 'Saving…' : target ? 'Attach import to this song' : serviceDateTitle(title)?'Save imported service':'Save imported song'}</button></div></footer>
    </>}
  </div></ContentPickerDialog>;
}

