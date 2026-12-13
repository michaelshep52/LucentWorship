import LibraryAiButton from '../components/LibraryAiButton';
import LibraryActionMenu from '../components/LibraryActionMenu';
import {Wrench,CheckCheck,Palette,Music2,RefreshCw} from 'lucide-react';
import {readDocumentBackupFiles} from '../lib/local-library/backup-limits';
import BulkSongRepair from '../components/BulkSongRepair';
import BulkBackground from '../components/BulkBackground';
import LibraryPreparation from '../components/LibraryPreparation';
import LocalUpdates from '../components/LocalUpdates';
import ServiceAssistant from '../components/ServiceAssistant';
import FreeSongPicker from '../components/FreeSongPicker';
import ContentPickerDialog from '../components/ContentPickerDialog';
import DisplaySetup from '../components/DisplaySetup';
import SavedContentList from '../components/SavedContentList';
import { localId } from '../lib/local-id';
import { useEffect, useRef, useState, useMemo } from 'react';
import { createLocalLibrary, inspectLocalLibraryBackup } from '../lib/local-library/repository';
import { openLocalLibraryDatabase } from '../lib/local-library/indexeddb';
import { songEditorDraft, songDocumentFromDraft, newSongDocumentFromDraft } from '../lib/local-library/song-editor';

import { buildSongRehearsal, parseSectionOrder } from '../lib/local-library/song-presentation';
import { filterLocalSongs } from '../lib/local-library/song-search';
import LocalRehearsal from '../components/LocalRehearsal';
import LocalAppearance from '../components/LocalAppearance';
import { useLocalAppearance } from '../lib/local-appearance';
import LocalOfflineSetup from '../components/LocalOfflineSetup';
import LocalServiceWorkspace from '../components/LocalServiceWorkspace';
import LocalHubPanel from '../components/LocalHubPanel';
import LocalSongOverview from '../components/LocalSongOverview';
import LocalBackgroundPicker from '../components/LocalBackgroundPicker';
import ServicePackageTools from '../components/ServicePackageTools';
import SongImport from '../components/SongImport';
import SongLyricDeckEditor from '../components/SongLyricDeckEditor';
import SongAppearance from '../components/SongAppearance';
import SongImportReview from '../components/SongImportReview';
import {importedChartDocument} from '../lib/local-library/song-export-import';
import {ensureLocalMedia} from '../lib/local-media';
import '../components/library-polish.css';

const buttonStyle = 'rounded border border-slate-500 px-3 py-2 disabled:opacity-40';
const inputStyle = 'w-full rounded border border-slate-500 bg-slate-900 p-2 text-white';

export default function LocalLibrary() {
  const [theme, changeTheme] = useLocalAppearance();
  const [view, setView] = useState('setlists');
  const [sectionVisit,setSectionVisit]=useState(0),[songEditorOpen,setSongEditorOpen]=useState(false);
  function navigate(section){setView(section);setSongEditorOpen(false);setSectionVisit(value=>value+1);setMessage('');setError('');}
  const [workspaceState, setWorkspaceState] = useState({ dirty: false, busy: false, live: false });
  const [library, setLibrary] = useState(null);
  const [songs, setSongs] = useState([]);
  const [search, setSearch] = useState('');
  const [songStatus, setSongStatus] = useState('all');
  const visibleSongs = useMemo(() => filterLocalSongs(songs, search, songStatus), [songs, search, songStatus]);
  const [freeSongsOpen,setFreeSongsOpen]=useState(false),[freeSongBusy,setFreeSongBusy]=useState(false),[songAiOpen,setSongAiOpen]=useState(false),[songAiBusy,setSongAiBusy]=useState(false);
  const [record, setRecord] = useState(null);
  const [preparationOpen,setPreparationOpen]=useState(false);
  const [importOpen, setImportOpen] = useState(false), [importBusy, setImportBusy] = useState(false);
  const [repairOpen,setRepairOpen]=useState(false),[bulkBackgroundOpen,setBulkBackgroundOpen]=useState(false);
  const [draft, setDraft] = useState(() => songEditorDraft());
  const [rehearsal, setRehearsal] = useState(null);
  const [dirty, setDirty] = useState(false);
  const [operationBusy, setBusy] = useState(false);
  const [toolsOpen,setToolsOpen]=useState(false),[packageBusy,setPackageBusy]=useState(false);
  const [mediaBusy,setMediaBusy]=useState(false);const busy=operationBusy||mediaBusy||songAiBusy||importBusy||packageBusy;
  const [message, setMessage] = useState('Opening local storage…');
  const [error, setError] = useState('');
  const [restore, setRestore] = useState(null);

  const [backupFiles, setBackupFiles] = useState([]);
  useEffect(() => () => { backupFiles.forEach(file => URL.revokeObjectURL(file.url)); }, [backupFiles]);
  const alive = useRef(true);
  const operation = useRef(false);

  useEffect(() => {
    let active = true;
    let driver;
    let changes;
    try { changes = new BroadcastChannel('lucent-library-updates'); changes.onmessage = event => window.dispatchEvent(new CustomEvent('lucent-library-committed', { detail: { ...event.data, fromAnotherWindow: true } })); } catch {}
    alive.current = true;
    openLocalLibraryDatabase().then(async opened => {
      driver = opened;
      if (!active) { opened.close(); return; }
      const repo = createLocalLibrary(opened, { onCommit: detail => { window.dispatchEvent(new CustomEvent('lucent-library-committed', { detail })); changes?.postMessage(detail); } });
      const rows = await repo.list('songs', { includeDeleted: true });
      // Confirm the upgraded app can read every saved collection before its
      // installer considers startup complete. This never writes library data.
      for(const collection of ['setlists','presentations'])await repo.list(collection,{includeDeleted:true});
      await window['lucentDesktop']?.updates?.('library-ready');
      if (active) { setLibrary(repo); setSongs(rows); setMessage('Local library ready. No sign-in or cloud library is required on this screen.'); }
    }).catch(reason => { if (active) { setError(reason.message); setMessage('Local library is unavailable. Nothing was sent to a server.'); } });
    return () => { active = false; alive.current = false; driver?.close(); changes?.close(); };
  }, []);

  useEffect(()=>{window['lucentDesktop']?.updates?.('editing',{busy:dirty||busy||workspaceState.dirty||workspaceState.busy||workspaceState.live||Boolean(rehearsal)}).catch(()=>{});},[dirty,busy,workspaceState.dirty,workspaceState.busy,workspaceState.live,rehearsal]);

  useEffect(() => {
    const protect = event => { if (dirty || busy) { event.preventDefault(); event.returnValue = ''; } };
    window.addEventListener('beforeunload', protect);
    return () => window.removeEventListener('beforeunload', protect);
  }, [dirty, busy]);

  useEffect(() => { const changed = event => { if (library && (event.detail?.reason === 'sync' || event.detail?.fromAnotherWindow)) library.list('songs', { includeDeleted: true }).then(rows => { if (alive.current) { setSongs(rows); setMessage('Saved library updated from sync or another window. Reopen an item to see its latest revision.'); } }).catch(() => {}); }; window.addEventListener('lucent-library-committed', changed); return () => window.removeEventListener('lucent-library-committed', changed); }, [library]);

  async function run(work) {
    if (operation.current) return;
    operation.current = true;
    setBusy(true); setError('');
    try { await work(); } catch (reason) { if (alive.current) setError(reason.message || 'The operation failed.'); }
    finally { operation.current = false; if (alive.current) setBusy(false); }
  }
  async function refresh() {
    const rows = await library.list('songs', { includeDeleted: true });
    if (alive.current) setSongs(rows);
  }
  function choose(next) {
    if (dirty) { setError('Save your changes or choose Discard changes before switching songs.'); return; }
    try { setDraft(songEditorDraft(next)); setRecord(next); setSongEditorOpen(true); setError(''); }
    catch (reason) { setError(reason.message); }
  }
  function edit(field, value) { setDraft(previous => ({ ...previous, [field]: value,...(field==='backgroundStyle'&&previous.lyricDeck&&['background_color','background_motion','background_palette','background_media','background_pan'].some(key=>JSON.stringify(previous.backgroundStyle?.[key])!==JSON.stringify(value[key]))?{lyricDeck:{...previous.lyricDeck,slides:previous.lyricDeck.slides.map(page=>{const{background_style:_style,...rest}=page;return rest;})}}:{}) })); setDirty(true); }
  function editSection(index, field, value) {
    edit('sections', draft.sections.map((section, i) => i === index ? { ...section, [field]: value } : section));
  }
  function save(asCopy = false) { run(async () => {
    const document = asCopy ? newSongDocumentFromDraft(draft, record?.document) : songDocumentFromDraft(draft, record?.document);
    const id = asCopy ? localId() : record?.id || localId();
    await ensureLocalMedia(document);
    const saved = await library.save('songs', id, document, { expectedRevision: asCopy ? 0 : record?.revision ?? 0 });
    if (!alive.current) return;
    setRecord(saved); setDraft(songEditorDraft(saved)); setDirty(false); setMessage('Song saved on this device. Export a backup to keep another copy.');
    await refresh();
  }); }
  function discard() {
    try { setDraft(songEditorDraft(record)); setDirty(false); setError(''); } catch (reason) { setError(reason.message); }
  }
  function archive(next, deleted) { run(async () => {
    if (dirty) throw new Error('Save or discard your draft before changing the library.');
    await library.setDeleted('songs', next.id, deleted, { expectedRevision: next.revision });
    if (!alive.current) return;
    if (record?.id === next.id) { setRecord(null); setDraft(songEditorDraft()); setSongEditorOpen(false); }
    setMessage(deleted ? 'Song moved to the recoverable archive.' : 'Song restored.');
    await refresh();
  }); }
  function download() { run(async () => {
    const texts = await library.exportBackupFiles();
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const files = texts.map((text, index) => ({ url: URL.createObjectURL(new Blob([text], { type: 'application/json' })), name: `lucent-library-${stamp}${texts.length > 1 ? `-part-${index + 1}-of-${texts.length}` : ''}.json` }));
    if (!alive.current) { files.forEach(file => URL.revokeObjectURL(file.url)); return; }
    setBackupFiles(files);
    setMessage(`Backup prepared in ${files.length} file(s). Save EVERY file using the links below, then inspect them together to verify completeness. Media and unsaved edits are excluded.`);
  }); }
  function previewRestore(event) {
    const files = Array.from(event.target.files || []); event.target.value = '';
    if (!files.length) return;
    setRestore(null);
    run(async () => {
      if (dirty) throw new Error('Save or discard your draft before restoring.');
      const text = await readDocumentBackupFiles(files);
      const summary = inspectLocalLibraryBackup(text);
      if (alive.current) setRestore({ text, summary });
    });
  }
  function confirmRestore() { run(async () => {
    await library.restoreIntoEmptyLibrary(restore.text);
    if (!alive.current) return;
    setRestore(null); setMessage('Documents restored into the empty local library. Media bytes were not included.');
    await refresh();
  }); }

  function previewRehearsal() { run(async()=>{
    const document=songDocumentFromDraft(draft,record?.document);await ensureLocalMedia(document);
    setRehearsal(buildSongRehearsal(document,parseSectionOrder(draft.rehearsalOrder,document.sections.length),{requireChords:false}));
  }); }

  const importAction = <button className="composer-button composer-ai" disabled={!library || busy || dirty || workspaceState.dirty || workspaceState.busy} onClick={() => setImportOpen(true)}>Import</button>;

  if (rehearsal) return <LocalRehearsal rehearsal={rehearsal} library={library} onClose={() => setRehearsal(null)} />;

  return <main data-theme={theme} className={workspaceState.live ? 'local-app min-h-screen' : 'local-app local-preparation min-h-screen'}>
    {repairOpen&&library&&<BulkSongRepair library={library} onClose={()=>setRepairOpen(false)} onFinished={refresh} onBusy={setImportBusy}/>} {bulkBackgroundOpen&&library&&<BulkBackground library={library} collection="songs" section="songs" onClose={()=>setBulkBackgroundOpen(false)} onFinished={refresh} onBusy={setImportBusy}/>} {preparationOpen&&library&&<LibraryPreparation library={library} onClose={()=>setPreparationOpen(false)} onBusy={setImportBusy} onFinished={refresh}/>}{importOpen && <SongImport onDone={async()=>{await refresh();setImportOpen(false);setSongEditorOpen(false);setMessage('Imported songs are saved. Open any Needs review draft to edit it.');}} onCommitted={refresh} library={library} currentRecord={songEditorOpen ? record : null} onBusy={setImportBusy} onClose={() => setImportOpen(false)} onSaved={async row => { await refresh(); setImportOpen(false); if(row.collection==='setlists'){navigate('setlists');setMessage('Imported service saved on this device.');return;} choose(row); setMessage('Import saved on this device. The lyrics and chord chart are editable and available offline.'); }}/>}
    <div className={workspaceState.live ? '' : 'local-preparation-shell'}>{songAiOpen&&<ContentPickerDialog title="Build song with AI" locked={songAiBusy} onClose={()=>setSongAiOpen(false)}><ServiceAssistant purpose="song" library={library} onBusy={setSongAiBusy} actionLabel="Open song" onAdd={async row=>{await refresh();setSongAiOpen(false);choose(row);}}/></ContentPickerDialog>}{freeSongsOpen&&<ContentPickerDialog title="Find free songs" busy={freeSongBusy} onClose={()=>setFreeSongsOpen(false)}><FreeSongPicker library={library} onBusy={setFreeSongBusy} onSaved={async row=>{await refresh();setFreeSongsOpen(false);choose(row);}}/></ContentPickerDialog>}
      <div hidden={workspaceState.live}><header className="local-preparation-header"><div className="local-app-heading"><div className="local-brand"><img className="local-brand-mark" src="/lucent-mark.svg" alt=""/><div><h1 aria-label="Lucent local library" className="text-2xl font-semibold">Lucent Worship</h1><p>Your service. Ready when you are.</p></div></div><div className="local-heading-actions"><DisplaySetup compact firstLaunch disabled={dirty||busy||workspaceState.dirty||workspaceState.busy}/><LocalAppearance theme={theme} onChange={changeTheme} /><LocalUpdates availableOnly live={workspaceState.live||Boolean(rehearsal)} busy={dirty||busy||workspaceState.dirty||workspaceState.busy}/><button className="composer-button" aria-label="Library tools" title="Library tools" disabled={!library||busy||dirty||workspaceState.dirty||workspaceState.busy} onClick={()=>setToolsOpen(true)}><Wrench size={16}/><span>Library tools</span></button></div></div>
        <LocalOfflineSetup compact library={library} dirty={dirty || workspaceState.dirty} />
        <LocalHubPanel library={library} />

      </header>
      <div className="local-preparation-navigation"><nav aria-label="Local library sections" className="local-preparation-tabs service-first-navigation"><div className="service-navigation-group"><span className="service-navigation-label">PREPARE &amp; PRESENT</span><button aria-pressed={view==='setlists'} className={buttonStyle} disabled={dirty||busy||workspaceState.dirty||workspaceState.busy} onClick={()=>navigate('setlists')}>Services</button></div><div className="service-navigation-group"><span className="service-navigation-label">CONTENT LIBRARY</span><div>{[['songs','Songs'],['presentations','Scriptures'],['animations','Animations']].map(([section,name])=><button key={section} aria-pressed={view===section} className={buttonStyle} disabled={dirty||busy||workspaceState.dirty||workspaceState.busy} onClick={()=>navigate(section)}>{name}</button>)}</div></div></nav>
      <p role="status" className="local-library-status">{message}</p>{error && <p role="alert" className="rounded border border-red-400 p-3 text-red-200">{error}</p>}

      </div>
      {toolsOpen&&<ContentPickerDialog title="Library tools" eyebrow="BACKUP · RECOVERY · APP" locked={busy||workspaceState.busy} onClose={()=>setToolsOpen(false)}><div className="library-utilities"><section className="library-utility-group"><h3>Back up or move your library</h3><p>Complete backups include your saved content, uploaded media and original repair copies.</p>      <ServicePackageTools library={library} disabled={busy||dirty||workspaceState.dirty||workspaceState.busy} onBusy={setPackageBusy} onImported={async()=>{await refresh();window.dispatchEvent(new CustomEvent('lucent-library-committed',{detail:{reason:'import',fromAnotherWindow:true}}));}}/>
      {backupFiles.length > 0 && <section aria-label="Backup files" className="space-y-2"><h2>Save every backup file</h2>{backupFiles.map(file => <a key={file.url} href={file.url} download={file.name} className="block underline">{file.name}</a>)}</section>}
      {restore && <section className="rounded border border-amber-300 p-4 space-y-2" aria-label="Restore preview">
        <h2 className="font-semibold">Restore preview</h2><p>{restore.summary.totalRecords} documents; media bytes are not included. Restore only succeeds if the entire local library is empty, including archived records. Nothing will be overwritten.</p>
        <button className={buttonStyle} disabled={busy || dirty || workspaceState.dirty || workspaceState.busy} onClick={confirmRestore}>Restore into empty library</button>{' '}
        <button className={buttonStyle} disabled={busy} onClick={() => setRestore(null)}>Cancel restore</button>
      </section>}</section><section className="library-utility-group"><h3>Document backup & recovery</h3><p>For documents without media. Select every part of one backup when restoring.</p>      <div className="local-library-tools">
        {view === 'songs' && <button className={buttonStyle} disabled={!library || busy || dirty || workspaceState.dirty || workspaceState.busy} onClick={() => run(refresh)}>Refresh library</button>}
        <button className={buttonStyle} disabled={!library || busy || dirty || workspaceState.dirty || workspaceState.busy} onClick={download} aria-label="Download document backup">Document backup (no media)</button>
        <label className="local-restore-button">Restore backup<input aria-label="Inspect backup (select every part)" type="file" multiple accept=".json,application/json" disabled={!library || busy || dirty || workspaceState.dirty || workspaceState.busy} onChange={previewRestore}/></label>
      </div></section><section className="library-utility-group"><h3>App updates</h3><LocalUpdates live={workspaceState.live||Boolean(rehearsal)} busy={dirty||busy||workspaceState.dirty||workspaceState.busy}/></section></div></ContentPickerDialog>}
      </div>
      {view==='songs'&&songEditorOpen&&<section className="library-purpose" aria-label="Song library purpose"><span className="composer-eyebrow">CONTENT LIBRARY</span><h2>Songs for your services</h2><p>Save lyrics and their matching chords here. Add a saved song to a service to include it in the live running order.</p></section>}{view !== 'songs' ? <LocalServiceWorkspace key={view+'-'+sectionVisit} library={library} collection={view==='animations'?'presentations':view} contentSection={view==='animations'?'animations':'scriptures'} onStatus={setWorkspaceState} /> : !songEditorOpen?<SavedContentList extraAction={<>{importAction}<LibraryAiButton label="Build song with AI" disabled={!library||busy||dirty} onClick={()=>setSongAiOpen(true)}/><LibraryActionMenu label="More song actions" disabled={!library||busy||dirty} items={[{heading:'Create'},{label:'Find free songs',icon:Music2,onSelect:()=>setFreeSongsOpen(true)},{separator:true},{heading:'Organize'},{label:'Bulk background',icon:Palette,onSelect:()=>setBulkBackgroundOpen(true)},{label:'Repair with local AI',icon:Wrench,onSelect:()=>setRepairOpen(true)},{label:'Verify library',icon:CheckCheck,onSelect:()=>setPreparationOpen(true)},{label:'Refresh library',icon:RefreshCw,onSelect:()=>run(refresh)}]}/></>} title="Songs" singular="song" section="songs" description="Your saved songs, ready to add to a service. Open one to edit its lyrics and chords." rows={songs} busy={!library||busy} onCreate={()=>choose(null)} onOpen={choose} onArchive={song=>archive(song,!song.deleted)}/>:<><div className="composer-actions"><button className="composer-button library-back" disabled={busy||dirty} onClick={()=>setSongEditorOpen(false)}>← All songs</button>{importAction}<LibraryAiButton label="Build song with AI" disabled={!library||busy||dirty} onClick={()=>setSongAiOpen(true)}/></div><div className="local-song-workbench">
        <aside className="space-y-3"><h2 className="text-xl">Songs</h2>{!songs.length && <p className="text-slate-400">No local songs yet.</p>}
          <label className="block">Search local songs<input className={inputStyle} type="search" maxLength={200} value={search} onChange={event => setSearch(event.target.value)} placeholder="Title, artist or lyric words" /></label>
          <label className="block">Show<select className={inputStyle} value={songStatus} onChange={event => setSongStatus(event.target.value)}><option value="all">All songs</option><option value="active">Active songs</option><option value="archived">Archived songs</option></select></label>
          <p role="status" className="text-sm text-slate-400">{visibleSongs.length} of {songs.length} songs shown</p>
          {songs.length > 0 && !visibleSongs.length && <p>No matching songs. Change the search or archive filter.</p>}
          {visibleSongs.map(song => <div key={song.id} className="rounded border border-slate-700 p-3 space-y-2">
            <p>{typeof song.document.title === 'string' ? song.document.title : 'Unsupported song'}{song.deleted ? ' (archived)' : ''}</p>
            {!song.deleted && <button className={buttonStyle} disabled={busy || dirty} onClick={() => choose(song)}>Edit</button>}{' '}
            <button className={buttonStyle} disabled={busy || dirty} onClick={() => archive(song, !song.deleted)}>{song.deleted ? 'Restore' : 'Archive'}</button>
          </div>)}
        </aside>
        <form className="space-y-4" onSubmit={event => { event.preventDefault(); save(); }}>
          <h2 className="text-xl">{record ? 'Edit song' : 'New song'}{dirty ? ' • unsaved' : ''}</h2>
          <fieldset disabled={!library || busy} className="space-y-4">
            <label className="block">Title<input autoFocus className={inputStyle} value={draft.title} onChange={event => edit('title', event.target.value)} required /></label>
            <SongImportReview song={{title:draft.title,sections:draft.sections,lyric_deck:draft.lyricDeck,import_review:draft.importReview}} onBusy={setImportBusy} value={draft.importReview} disabled={busy} onChange={value=>edit('importReview',value)} onRecover={page=>{const index=draft.lyricDeck?.slides.findIndex(slide=>slide.blank&&slide.label===page.label);if(index===undefined||index<0){setError('This page was edited or moved. Copy the retained text into the correct lyric page.');return;}edit('lyricDeck',{...draft.lyricDeck,slides:draft.lyricDeck.slides.map((slide,i)=>i===index?{...slide,lyrics:page.lyrics,blank:false}:slide)});}} onRebuild={text=>{try{const source=importedChartDocument(text,draft.title,'Saved chart');edit('sections',source.sections);}catch(error){setError(error.message);}}}/>
          <SongAppearance style={draft.backgroundStyle||{}} onChange={style=>edit('backgroundStyle',style)} disabled={busy}/><LocalBackgroundPicker key={record?.id||'new'} onBusyChange={setMediaBusy} style={draft.backgroundStyle||{}} disabled={busy} onChange={style=>edit('backgroundStyle',style)}/><ServicePackageTools serviceOnly library={library} record={record} disabled={busy||dirty||!record}/><label className="block">Artist / writer<input className={inputStyle} value={draft.artist} onChange={event => edit('artist', event.target.value)}/></label>
            {draft.lyricDeck && <SongLyricDeckEditor deck={draft.lyricDeck} onChange={value => edit('lyricDeck', value)} inputClass={inputStyle} buttonClass={buttonStyle}/>}
            {draft.lyricDeck && <h3>Full source chord chart · preserved separately</h3>}
            {draft.sections.map((section, index) => <section key={index} className="rounded border border-slate-700 p-3 space-y-2">
              <label className="block">Section {index + 1} label<input className={inputStyle} value={section.label || ''} onChange={event => editSection(index, 'label', event.target.value)}/></label>
              <label className="block">Lyrics<textarea aria-label="Lyrics" className={inputStyle} rows={6} value={section.lyrics} onChange={event => editSection(index, 'lyrics', event.target.value)}/></label>
              <label className="block">Lyrics + chords for display 3<textarea aria-label="Lyrics + chords for display 3" className={inputStyle + ' song-import-monospace'} maxLength={2000} rows={4} value={section.musician_text || ''} onChange={event => editSection(index, 'musician_text', event.target.value)}/></label>
              <p className="text-sm text-slate-400">Each song needs two parallel versions: lyrics for displays 1 + 2, and lyrics with chords for display 3. You can add and rehearse an unfinished draft. Missing chord cues stay blank on display 3 and are flagged in the presenter. {draft.lyricDeck?'The attached lyric deck above sets the live cue order.':draft.importLayout?'Each imported chart section is one cue. Use Add section for shorter pages, or attach a lyric deck and review a split.':'For a section with multiple lyric pages, separate matching chord pages with a line containing ---.'}</p>
            </section>)}
            <label className="block">Rehearsal order (optional, e.g. 1,2,1,2)
              <input className={inputStyle} disabled={Boolean(draft.lyricDeck)} value={draft.rehearsalOrder} onChange={event => edit('rehearsalOrder', event.target.value)} placeholder="Blank uses sections in the order shown" />
              {draft.lyricDeck && <span>Attached lyric slides set the live order. Switch to chord-chart pages to use a section order.</span>}
              <span className="block text-sm text-slate-400">Saved with this song on this device. Uses these section numbers, not imported arrangement metadata. Repeated numbers repeat a chorus or verse.</span>
            </label>
            <button type="button" className={buttonStyle} onClick={previewRehearsal}>Rehearse current draft</button>{' '}
            <button type="button" className={buttonStyle} onClick={() => edit('sections', [...draft.sections, { type: 'verse', label: `Section ${draft.sections.length + 1}`, lyrics: '' }])}>Add section</button>{' '}
            <button type="submit" className={buttonStyle}>Save on this device</button>{' '}
            {record && <><button type="button" className={buttonStyle} onClick={() => save(true)}>Save draft as a new song</button>{' '}</>}
            <button type="button" className={buttonStyle} disabled={!dirty} onClick={discard}>Discard changes</button>
          </fieldset>
        </form>
        <LocalSongOverview draft={draft}/>
      </div></>}
    </div>
  </main>;
}
