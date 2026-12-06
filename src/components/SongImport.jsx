import { useEffect, useMemo, useRef, useState } from 'react';
import { FileMusic, Presentation, Upload } from 'lucide-react';
import ContentPickerDialog from './ContentPickerDialog';
import LocalSlideOutput from './LocalSlideOutput';
import { inspectOfficeSongFile } from '../lib/office-song-import';
import { parseSongContent, stripChordsFromLyrics } from '../lib/song-import';
import { chartPageChoices, importedChartDocument, importedTitleKey, matchDeckChords, mergeSongExportImport } from '../lib/local-library/song-export-import';
import { localId } from '../lib/local-id';
import './song-import.css';

export default function SongImport({ library, currentRecord, onClose, onSaved, onBusy }) {
  const [kind, setKind] = useState(''), [preview, setPreview] = useState(null), [error, setError] = useState('');
  const [rows, setRows] = useState([]), [busy, setBusy] = useState(false), [title, setTitle] = useState('');
  const [chartText, setChartText] = useState(''), [slides, setSlides] = useState([]), [tableMode, setTableMode] = useState('');
  const [lyricEdits, setLyricEdits] = useState({});
  const [destination, setDestination] = useState(''), [targetId, setTargetId] = useState(''), [search, setSearch] = useState('');
  const [replace, setReplace] = useState(false), [reviewed, setReviewed] = useState(false);
  const operation = useRef(false);
  useEffect(() => { let active = true; library.list('songs').then(value => { if (active) setRows(value); }).catch(reason => { if (active) setError(reason.message); }); return () => { active = false; }; }, [library]);
  const activeRows = rows.filter(row => !row.deleted), matches = activeRows.filter(row => importedTitleKey(row.document.title) === importedTitleKey(title));
  const target = destination === 'link' ? activeRows.find(row => row.id === targetId) : null;
  const choices = useMemo(() => chartPageChoices(target?.document), [target]);
  const effectiveSlides = useMemo(() => matchDeckChords(slides, target?.document), [slides, target]);
  const chart = useMemo(() => { if (!preview || kind !== 'chart') return { document: null, error: '' }; try { return { document: importedChartDocument(chartText, title, preview.fileName), error: '' }; } catch (reason) { return { document: null, error: reason.message }; } }, [chartText, title, preview, kind]);
  const effectiveChart = chart.document ? { ...chart.document, sections: chart.document.sections.map((section, index) => ({ ...section, lyrics: Object.hasOwn(lyricEdits, index) ? stripChordsFromLyrics(lyricEdits[index]) : section.lyrics })) } : null;
  const occupied = Boolean(target && (kind === 'deck' ? target.document.lyric_deck : target.document.sections?.some(section => section.lyrics?.trim() || section.musician_text?.trim())));
  const warnings = preview?.warnings || [], slideWarnings = slides.some(slide => slide.warnings?.length), needsReview = warnings.length || slideWarnings;

  function lock(value) { operation.current = value; setBusy(value); onBusy(value); }
  async function upload(event) {
    const file = event.target.files?.[0]; event.target.value = '';
    if (!file || operation.current) return;
    lock(true); setError(''); setPreview(null); setReplace(false); setReviewed(false); setTableMode(''); setLyricEdits({});
    try {
      if (file.size > 20 * 1024 * 1024) throw Error('Choose an export no larger than 20 MiB.');
      let result;
      if (/\.(docx|pptx)$/i.test(file.name)) result = await inspectOfficeSongFile(file);
      else if (kind === 'chart' && /\.(txt|cho|chordpro|pro)$/i.test(file.name)) {
        if (file.size > 1024 * 1024) throw Error('Text charts must be no larger than 1 MiB.');
        const text = await file.text();
        if (text.length > 250000 || text.includes('\0')) throw Error('Choose a text chord chart of at most 250,000 characters.');
        const song = parseSongContent(text, file.name);
        result = { kind: 'chart', fileName: file.name, title: song.title, chartText: text, warnings: ['Review section labels and chord alignment. Bracketed chords and separate chord lines stay in the chart and are removed from the audience lyrics.'] };
      } else throw Error(kind === 'deck' ? 'Choose a PowerPoint (.pptx) export from Google Slides.' : 'Choose a Word (.docx), ChordPro (.cho, .chordpro, .pro) or plain text (.txt) chart.');
      if (result.kind !== kind) throw Error('This file belongs to the other import option. Choose the matching import option first.');
      const latest = await library.list('songs');
      setRows(latest); setPreview(result); setTitle(result.title); setChartText(result.chartText || ''); setSlides(result.slides || []); setTargetId(''); setSearch(result.title);
      setDestination(latest.some(row => !row.deleted && importedTitleKey(row.document.title) === importedTitleKey(result.title)) ? '' : 'new');
    } catch (reason) { setError(`${file.name}: ${reason.message || 'The file could not be read.'}`); }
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
      const document = mergeSongExportImport({ kind, title: destination === 'copy' ? `${title.slice(0, 180)} (imported copy)` : title, chart: effectiveChart, slides: effectiveSlides, existing: target, replace });
      const row = await library.save('songs', target?.id || localId(), document, { expectedRevision: target?.revision ?? 0 });
      await onSaved(row);
    } catch (reason) { setError(`${preview?.fileName || 'Import'}: ${reason.message || 'Saving failed. Your preview is retained; try again.'}`); }
    finally { lock(false); }
  }

  return <ContentPickerDialog title="Import a song" eyebrow="GOOGLE EXPORTS · SAVED LOCALLY" locked={busy} onClose={onClose}><div className="song-import">
    <p>Bring your existing music into Lucent. Files stay on this device, remain editable and work offline. No Google sign-in is required.</p>
    <div className="song-import-paths">{[['chart', 'Chord chart from Google Docs', FileMusic], ['deck', 'Lyric deck from Google Slides', Presentation]].map(([value, label, Icon]) => <button key={String(value)} className="composer-button" aria-pressed={kind === value} disabled={busy} onClick={() => { setKind(String(value)); setPreview(null); setError(''); }}><Icon size={22}/><strong>{String(label)}</strong><small>{value === 'chart' ? 'Lyrics and aligned chords · Word or text' : 'Editable lyrics · PowerPoint slide order'}</small></button>)}</div>
    {kind && <section className="song-import-upload"><h3>{kind === 'chart' ? 'Download your chart from Google Docs' : 'Download your deck from Google Slides'}</h3><p>In Google {kind === 'chart' ? 'Docs' : 'Slides'}, choose <b>File → Download → {kind === 'chart' ? 'Microsoft Word (.docx)' : 'Microsoft PowerPoint (.pptx)'}</b>. Then choose the downloaded file below.</p><label className="composer-button"><Upload size={16}/>{busy ? 'Inspecting…' : 'Choose export file'}<input type="file" aria-label={kind === 'chart' ? 'Choose chord chart export' : 'Choose lyric deck export'} accept={kind === 'chart' ? '.docx,.txt,.cho,.chordpro,.pro' : '.pptx'} disabled={busy} onChange={upload}/></label><small>20 MiB per Office export; 64 MiB expanded. Import one file at a time. Direct Google picking needs an app sign-in setup and is not configured; keep private documents private.</small></section>}
    {error && <p role="alert" className="composer-error">{error}</p>}
    {preview && <>
      <header className="song-import-file"><h3>Preview · {preview.fileName}</h3><span>Nothing is saved until you confirm.</span></header>
      <label>Song title<input className="composer-input" maxLength={200} value={title} disabled={busy} onChange={event => { setTitle(event.target.value); setReviewed(false); }}/></label>
      <section aria-label="Import warnings" className="song-import-warnings"><h4>Review before saving</h4><ul>{warnings.map((warning, i) => <li key={i}>{warning}</li>)}</ul></section>
      {kind === 'chart' && <>
        {preview.tableTexts && <label>Table reading order<select aria-label="Table reading order" className="composer-input" value={tableMode} disabled={busy} onChange={event => { setTableMode(event.target.value); if (event.target.value) setChartText(preview.tableTexts[event.target.value]); setReviewed(false); setLyricEdits({}); }}><option value="">Choose a layout…</option><option value="rows">Each row, one cell after the other</option><option value="columns">Read down the first column, then the next</option><option value="aligned">Keep cells side by side in monospaced columns</option></select></label>}
        <label>Editable chord chart<textarea aria-label="Editable chord chart" className="composer-input song-import-monospace" rows={12} value={chartText} maxLength={250000} disabled={busy} onChange={event => { setChartText(event.target.value); setReviewed(false); setLyricEdits({}); }}/></label>
        <p className="composer-muted">Adjust spacing and section headings here. The left preview contains audience lyrics only; the right preserves your chart. Long sections may need smaller sections or matching chord pages before going live.</p>
        {chart.error && <p role="alert" className="composer-error">{chart.error}</p>}
        <div className="song-import-chart-pages">{effectiveChart?.sections.map((section, index) => <article key={index}><h4>{section.label}</h4><label>Audience lyrics for section {index + 1}<textarea aria-label={`Audience lyrics for section ${index + 1}`} className="composer-input" rows={4} maxLength={2000} disabled={busy} value={Object.hasOwn(lyricEdits, index) ? lyricEdits[index] : section.lyrics} onChange={event => { setLyricEdits(value => ({ ...value, [index]: event.target.value })); setReviewed(false); }}/></label><p className="composer-muted">Correct any unusual chord notation or non-lyric text here without changing the full chart. Editing the chart above regenerates these lyrics.</p><div className="song-import-pair"><ImportPreview label="Audience lyrics" text={section.lyrics}/><ImportPreview label="Lyrics + chords" text={section.musician_text}/></div></article>)}</div>
      </>}
      <section className="song-import-destination" aria-label="Import destination"><h3>Save to your song library</h3>{matches.length > 0 && <p>A saved song has this name. Choose explicitly; your existing song will not be overwritten by default.</p>}<div className="composer-actions"><button className="composer-button" aria-pressed={destination === (matches.length ? 'copy' : 'new')} disabled={busy} onClick={() => { setDestination(matches.length ? 'copy' : 'new'); setTargetId(''); setReplace(false); }}>{matches.length ? 'Create a copy' : 'Create a new song'}</button><button className="composer-button" aria-pressed={destination === 'link'} disabled={busy} onClick={() => setDestination('link')}>Link to an existing song</button></div>
        {destination === 'link' && <><label>Find a saved song<input className="composer-input" type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Search song titles"/></label>{currentRecord && <button className="composer-button" disabled={busy} onClick={() => chooseTarget(activeRows.find(row => row.id === currentRecord.id) || currentRecord)}>Use current song · {currentRecord.document.title}</button>}<div className="song-import-matches">{activeRows.filter(row => importedTitleKey(row.document.title).includes(importedTitleKey(search))).slice(0, 20).map(row => <button key={row.id} className="composer-button" disabled={busy} aria-pressed={targetId === row.id} onClick={() => chooseTarget(row)}><strong>{row.document.title}</strong><small>{row.document.artist || 'Saved on this device'}</small></button>)}</div>{target && <p role="status">Linking to “{target.document.title}”. {kind === 'deck' ? 'Its full chord chart, background and metadata stay intact.' : 'Its attached lyric deck stays intact.'}</p>}</>}
        {occupied && <label className="song-import-check"><input type="checkbox" checked={replace} disabled={busy} onChange={event => setReplace(event.target.checked)}/>I explicitly want to replace this song’s existing {kind === 'chart' ? 'chord chart and chart lyrics' : 'lyric deck'}. Save a backup first if you need the old version.</label>}
      </section>
      {kind === 'deck' && <section aria-label="Imported lyric slides" className="song-import-slides"><h3>{slides.length} slides · original order</h3><p>Choose what happens to every slide. Matching chart pages fill in automatically; review or adjust the chords for each cue. Unmatched pages stay editable but need chords before going live.</p>{effectiveSlides.map((slide, index) => <article key={index} aria-label={`Import slide ${index + 1}`}><header><h4>Slide {slide.number}</h4><select className="composer-input" aria-label={`Slide ${index + 1} action`} disabled={busy} value={slide.decision} onChange={event => updateSlide(index, { decision: event.target.value })}><option value="">Choose an action…</option><option value="include">Include editable lyrics</option><option value="blank">Keep as a blank cue</option><option value="skip">Skip this slide</option></select></header>{slide.warnings.length > 0 && <ul className="song-import-warnings">{slide.warnings.map((warning, i) => <li key={i}>{warning}</li>)}</ul>}
        {slide.blocks.length > 1 && <fieldset className="song-import-blocks"><legend>Text boxes to include · document order</legend>{slide.blocks.map((block, blockIndex) => <label className="song-import-check" key={block.id}><input type="checkbox" checked={block.selected} disabled={busy} onChange={event => { const blocks = slide.blocks.map((b, i) => i === blockIndex ? { ...b, selected: event.target.checked } : b); updateSlide(index, { blocks, lyrics: stripChordsFromLyrics(blocks.filter(b => b.selected).map(b => b.text).join('\n')) }); }}/><span>{block.text}</span></label>)}</fieldset>}
        {slide.decision === 'include' && <><label>Lyrics for slide {index + 1}<textarea aria-label={`Lyrics for slide ${index + 1}`} className="composer-input" maxLength={2000} rows={4} disabled={busy} value={slide.lyrics} onChange={event => updateSlide(index, { lyrics: event.target.value })}/></label>{choices.length > 0 && <label>Chart page for slide {index + 1}<select aria-label={`Chart page for slide ${index + 1}`} className="composer-input" disabled={busy} value="" onChange={event => { if (event.target.value !== '') updateSlide(index, { musician_text: choices[Number(event.target.value)].musician_text }); }}><option value="">Choose a chart page to copy…</option>{choices.map((choice, i) => <option value={i} key={i}>{choice.label}</option>)}</select></label>}<label>Lyrics + chords for slide {index + 1}<textarea aria-label={`Lyrics + chords for slide ${index + 1}`} className="composer-input song-import-monospace" maxLength={2000} rows={4} disabled={busy} value={slide.musician_text} onChange={event => updateSlide(index, { musician_text: event.target.value })}/></label>{!slide.musician_text.trim() && <p className="composer-muted">No exact chord match. Select a chart page or add chords here before presenting.</p>}</>}
        <div className="song-import-pair"><ImportPreview label="Audience lyrics" text={slide.decision === 'include' ? stripChordsFromLyrics(slide.lyrics) : ''}/><ImportPreview label="Lyrics + chords" text={slide.decision === 'include' ? slide.musician_text : ''}/></div>{slide.decision === 'skip' && <p>This slide will be skipped by your explicit choice.</p>}
      </article>)}</section>}
      <footer className="song-import-actions">{needsReview > 0 && <label className="song-import-check"><input type="checkbox" checked={reviewed} disabled={busy} onChange={event => setReviewed(event.target.checked)}/>I reviewed the warnings, audience lyrics and chord alignment.</label>}<div className="composer-actions"><button className="composer-button" disabled={busy} onClick={onClose}>Cancel import</button><button className="composer-button composer-save" disabled={busy || !destination || (matches.length > 0 && destination === 'new') || (destination === 'link' && !target) || (occupied && !replace) || (Boolean(needsReview) && !reviewed)} onClick={save}>{busy ? 'Saving…' : target ? 'Attach import to this song' : 'Save imported song'}</button></div></footer>
    </>}
  </div></ContentPickerDialog>;
}

function ImportPreview({ label, text }) { return <div><span className="song-import-preview-label">{label}</span><div className="song-import-preview"><LocalSlideOutput content={text} appearance={{}} blank={!text} thumbnail animate={false}/></div><pre className="song-import-text">{text || 'Blank'}</pre></div>; }
