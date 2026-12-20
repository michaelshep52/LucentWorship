import LibraryAiButton from './LibraryAiButton';
import LibraryActionMenu from './LibraryActionMenu';
import {Palette,Wrench} from 'lucide-react';
import BulkSongRepair from './BulkSongRepair';
import BulkBackground from './BulkBackground';
import {serviceDateTitle} from '../lib/service-date';
import LibraryContentImport from './LibraryContentImport';
import StockAnimations from './StockAnimations';
import PresentationImportNotes from './PresentationImportNotes';
import {motionBackground} from '../lib/motion-catalog';
import {MOTIONS} from '../lib/motion-catalog';
import ScriptureLookup from './ScriptureLookup';
import ServiceAssistant from './ServiceAssistant';
import {detachedScriptureItem,loadOfflineBible,lookupScripture,looksLikeReference,scripturePresentation} from '../lib/scripture-lookup';
import {rankBySearch,searchScore,searchSnippet} from '../lib/content-search';
import SavedContentList from './SavedContentList';
import ContentPickerDialog from './ContentPickerDialog';
import {presentationSection,contentLabel,snapshotContentLabel} from '../lib/local-library/content-sections';
import { localId } from '../lib/local-id';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { localServiceRun, moveLocalEntry, newLibraryPresentation, newLocalSetlist, newLocalSlide, presentationDocument, setlistDocument, snapshotSetlistItem, songSlides, serviceBackground } from '../lib/local-library/service-documents';
import LocalRehearsal from './LocalRehearsal';
import LocalSlideOutput from './LocalSlideOutput';
import { Plus, Search, Play, Save, ArrowUp, ArrowDown, Copy, Trash2, Music2, LayoutTemplate, GripVertical, ChevronLeft, ChevronRight, RefreshCw, Undo2, Clock3, Sparkles, Check } from 'lucide-react';
import { formatSlideContent } from '../lib/slide-content';
import './service-composer.css';
import LocalBackgroundPicker from './LocalBackgroundPicker';
import SlideOverview from './SlideOverview';
import ServicePackageTools from './ServicePackageTools';
import {ensureLocalMedia} from '../lib/local-media';
const button = 'composer-button';
const input = 'composer-input';
const looks = [{name:'Midnight',background_color:'#111827',text_color:'#ffffff'},{name:'Indigo',background_color:'#312e81',text_color:'#ffffff'},{name:'Forest',background_color:'#153e35',text_color:'#f7fee7'},{name:'Warm light',background_color:'#f5efe4',text_color:'#292524'}];

export default function LocalServiceWorkspace({ library, collection, onStatus, contentSection='scriptures' }) {
  const isSetlist = collection === 'setlists';
  const isAnimation=!isSetlist&&contentSection==='animations';
  const label = isSetlist ? 'service' : isAnimation?'animation':'scripture';
  const plural = isSetlist ? 'services' : isAnimation?'animations':'scriptures';
  const validate = isSetlist ? setlistDocument : presentationDocument;
  const fresh = isSetlist ? newLocalSetlist : ()=>newLibraryPresentation(contentSection);
  const [editorOpen,setEditorOpen]=useState(false),[sourcesOpen,setSourcesOpen]=useState(false),[slideOptions,setSlideOptions]=useState(false);
  const [rows, setRows] = useState([]), [sources, setSources] = useState([]);
  const [record, setRecord] = useState(null), [draft, setDraft] = useState(() => /** @type {any} */ (fresh()));
  const [dirty, setDirty] = useState(false), [operationBusy, setBusy] = useState(true);
  const [mediaBusy,setMediaBusy]=useState(false),[assistantBusy,setAssistantBusy]=useState(false),[helper,setHelper]=useState('');const busy=operationBusy||mediaBusy||assistantBusy;
  const [error, setError] = useState(''), [message, setMessage] = useState('');
  const [selected, setSelected] = useState(0), [sourceKey, setSourceKey] = useState('');
  const [live, setLive] = useState(null), [undo, setUndo] = useState(null);
  const [quickPassage,setQuickPassage]=useState(null),[sourceSearch,setSourceSearch]=useState(''),[sourceFilter,setSourceFilter]=useState('all'),[documentSearch,setDocumentSearch]=useState(''),[previewPage,setPreviewPage]=useState(0);
  const textEditor=useRef(null),sourceSearchField=useRef(null);
  useEffect(()=>setPreviewPage(0),[record?.id]);
  const active = useRef(true), operation = useRef(false), loadVersion = useRef(0);
  useLayoutEffect(() => { onStatus({ dirty, busy, live: Boolean(live) }); }, [dirty, busy, live, onStatus]);
  useEffect(() => {
    active.current = true;
    return () => { active.current = false; onStatus({ dirty: false, busy: false, live: false }); };
  }, [onStatus]);
  useEffect(() => {
    const protect = event => { if (dirty || busy) { event.preventDefault(); event.returnValue = ''; } };
    window.addEventListener('beforeunload', protect);
    return () => window.removeEventListener('beforeunload', protect);
  }, [dirty, busy]);
  async function refresh() {
    const version = ++loadVersion.current;
    const [documents, songs, presentations] = await Promise.all([library.list(collection, { includeDeleted: true }), library.list('songs'), library.list('presentations')]);
    if (active.current && version === loadVersion.current) {
      setRows(isSetlist?documents:documents.filter(row=>presentationSection(row.document)===contentSection));
      setSources(isSetlist ? [...songs.filter(row=>!serviceDateTitle(row.document.title)).map(row => ({ collection: 'songs', row })), ...presentations.filter(row => row.document.kind === 'local-presentation').map(row => ({ collection: 'presentations', row }))] : songs.filter(row=>!serviceDateTitle(row.document.title)).map(row => ({ collection: 'songs', row })));
    }
  }
  async function run(work) {
    if (operation.current) return;
    operation.current = true; setBusy(true); setError('');
    try { await work(); } catch (reason) { if (active.current) setError(reason.message || 'Local operation failed. Your draft was retained.'); }
    finally { operation.current = false; if (active.current) setBusy(false); }
  }
  useEffect(() => { if (library) run(refresh); }, [library, collection]);
  useEffect(() => { let timer; const changed = event => { if (event.detail?.reason !== 'sync' && event.detail?.reason !== 'restore' && !event.detail?.fromAnotherWindow) return; clearTimeout(timer); timer = setTimeout(() => { if (library) refresh().catch(() => {}); }, 50); }; window.addEventListener('lucent-library-committed', changed); return () => { clearTimeout(timer); window.removeEventListener('lucent-library-committed', changed); }; }, [library, collection]);
  function choose(next) {
    if (dirty || operation.current) { setError('Save or discard your draft before switching documents.'); return; }
    try {
      const document = next ? validate(next.document) : fresh();
      setEditorOpen(true);setSourcesOpen(false);setSlideOptions(false);
      setRecord(next); setDraft(document); setPreviewPage(0); setSelected(0); setUndo(null); setError(''); setMessage('');
    } catch (reason) { setError(reason.message); }
  }
  function change(next) { setDraft(previous => {const value=typeof next === 'function' ? next(previous) : next;return isSetlist&&value.background_style?serviceBackground(value,value.background_style):value;}); setDirty(true); setUndo(null); }
  function save(copy = false) { run(async () => {
    const document = validate(draft);
    await ensureLocalMedia(document);
    const id = copy ? localId() : record?.id || localId();
    if (copy) delete document.id;
    const saved = await library.save(collection, id, document, { expectedRevision: copy ? 0 : record?.revision ?? 0 });
    if (!active.current) return;
    setRecord(saved); setDraft(saved.document); setDirty(false); setUndo(null);
    setMessage(`${label[0].toUpperCase()+label.slice(1)} saved on this device.`); await refresh();
  }); }
  function discard() {
    try { setDraft(record ? validate(record.document) : fresh()); setDirty(false); setSelected(0); setUndo(null); setError(''); }
    catch (reason) { setError(reason.message); }
  }
  function archive(row) { run(async () => {
    if (dirty) throw new Error('Save or discard your draft before changing the library.');
    await library.setDeleted(collection, row.id, !row.deleted, { expectedRevision: row.revision });
    if (record?.id === row.id) { setRecord(null); setDraft(fresh()); setSelected(0); setUndo(null); setEditorOpen(false); }
    await refresh(); setMessage(row.deleted ? 'Document restored.' : 'Document archived; it remains in backups.');
  }); }
  function addSource(key = sourceKey) { run(async () => {
    const source = sources.find(item => `${item.collection}:${item.row.id}` === key);
    if (!source) throw new Error('Choose a saved source first.');
    const latest = await library.get(source.collection, source.row.id);
    if (isSetlist) {
      const item = snapshotSetlistItem(source.collection, latest);
      const next = { ...draft, items: [...draft.items, item] };
      // Structural limits are checked now, even before the title is entered.
      setlistDocument({ ...next, title: next.title || 'Untitled' }); change(next); setSelected(next.items.length - 1);
    } else {
      const slides = songSlides(latest);
      const next = { ...draft, slides: [...draft.slides, ...slides] };
      presentationDocument({ ...next, title: next.title || 'Untitled' }); change(next); setSelected(draft.slides.length);
    }
    setSourcesOpen(false);setMessage(isSetlist?'Added to your service.':'Song pages added.');
  }); }
  function updateSnapshot() { run(async () => {
    const item = draft.items[selected];
    const latest = await library.get(item.sourceCollection, item.sourceId);
    const replacement = { ...snapshotSetlistItem(item.sourceCollection, latest), id: item.id, operator_notes: item.operator_notes };
    change({ ...draft, items: draft.items.map((value, index) => index === selected ? replacement : value) });
    setPreviewPage(0);setMessage('Selected item updated from the saved library. Save the service to keep this change.');
  }); }
  const entries = isSetlist ? draft.items : draft.slides;
  const entry = entries[selected];
  function updateEntry(fields) {
    const key = isSetlist ? 'items' : 'slides';
    change(previous => ({ ...previous, [key]: previous[key].map((value, index) => index === selected ? { ...value, ...fields, ...(fields.style ? { style: { ...value.style, ...fields.style } } : {}) } : value) }));
  }
  function move(delta) {
    const next = moveLocalEntry(entries, selected, delta);
    if (next === entries) return;
    change({ ...draft, [isSetlist ? 'items' : 'slides']: next }); setSelected(selected + delta);
  }
  function remove() {
    if (!entry || (!isSetlist && entries.length === 1)) return;
    const previous = structuredClone(draft), previousSelected = selected;
    const next = { ...draft, [isSetlist ? 'items' : 'slides']: entries.filter((_, index) => index !== selected) };
    change(next); setSelected(Math.max(0, selected - 1));
    setUndo({ previous, previousSelected, after: JSON.stringify(next) });
  }
  function undoRemoval() {
    if (!undo || JSON.stringify(draft) !== undo.after) { setError('Later edits prevent undo without overwriting changes.'); return; }
    setDraft(undo.previous); setSelected(undo.previousSelected); setDirty(true); setUndo(null);
  }
  function duplicate() {
    const copy = { ...structuredClone(entry), id: localId() };
    const next = [...entries]; next.splice(selected + 1, 0, copy);
    const document = { ...draft, [isSetlist ? 'items' : 'slides']: next };
    try { validate({ ...document, title: document.title || 'Untitled' }); change(document); setSelected(selected + 1); }
    catch (reason) { setError(reason.message); }
  }
  function goLive() { run(async () => {
    if (dirty || !record) throw new Error('Save this document before going live.');
    const latest = await library.get(collection, record.id);
    if (!latest || latest.revision !== record.revision) throw new Error('This document changed in another window. Refresh and reopen it before going live. Your draft was retained.');
    await ensureLocalMedia(latest.document);
    setLive(localServiceRun(collection, latest.document, latest));
  }); }
  function addSlide(type = 'text') {
    const slide = newLocalSlide(type);if(isAnimation&&type!=='blank')slide.style={...slide.style,background_motion:'aurora',transition:'fade'};setSlideOptions(false);
    change(previous => ({ ...previous, slides: [...previous.slides, slide] })); setSelected(entries.length);
  }
  function dropEntry(event, index) {
    event.preventDefault();
    if (busy) return;
    const id=event.dataTransfer.getData('application/x-lucent-entry'),from=entries.findIndex(item=>item.id===id);
    if(from<0||from===index)return;
    const next=[...entries],selectedId=entry?.id;next.splice(index,0,next.splice(from,1)[0]);
    change({...draft,[isSetlist?'items':'slides']:next});setSelected(next.findIndex(item=>item.id===selectedId));
  }
  const matchingSources=rankBySearch(sources.filter(source=>sourceFilter==='all'||(source.collection==='songs'?sourceFilter==='songs':presentationSection(source.row.document)===sourceFilter)),sourceSearch,source=>source.row.document);
  // A typed Bible reference such as John 3:16 can be added straight from the search box.
  useEffect(()=>{let active=true;setQuickPassage(null);const text=sourceSearch.trim();if(!sourcesOpen||!looksLikeReference(text)||(isSetlist?!['all','scriptures'].includes(sourceFilter):contentSection!=='scriptures'))return;const timer=setTimeout(()=>loadOfflineBible().then(bible=>{if(active)setQuickPassage(lookupScripture(bible,text));}).catch(()=>{}),250);return()=>{active=false;clearTimeout(timer);};},[sourceSearch,sourceFilter,sourcesOpen,isSetlist,contentSection]);
  const previewSlides=isSetlist?entry?.slides||[]:[entry].filter(Boolean);
  const previewSlide=previewSlides[Math.min(previewPage,previewSlides.length-1)];
  const overviewSlides=isSetlist?entries.flatMap((item,itemIndex)=>item.slides.map((slide,pageIndex)=>({...slide,id:item.id+':'+slide.id,serviceTitle:item.title,source_song:item.sourceCollection==='songs'||Boolean(slide.source_song),itemIndex,pageIndex}))):entries;
  const selectedOverview=isSetlist?overviewSlides.findIndex(slide=>slide.itemIndex===selected&&slide.pageIndex===previewPage):selected;
  const slideCount=isSetlist?entries.reduce((count,item)=>count+item.slides.length,0):entries.length;
  function openSources(){setSourceFilter('all');setSourceSearch('');setSourcesOpen(true);}
  function sourceShelf() { return <section className="composer-source-shelf" aria-label="Content browser">
    <div className="composer-section-heading"><div><span className="composer-eyebrow">YOUR LIBRARY</span><h3>{isSetlist?'Add to this service':'Add a song'}</h3></div><span className="composer-count">{sources.length}</span></div>
    <label className="composer-search"><Search size={16}/><input ref={sourceSearchField} aria-label="Search content to add" placeholder={isSetlist?"Song title or lyrics, a scripture, or a reference like John 3:16":"Find songs, scriptures or animations…"} value={sourceSearch} onChange={event=>setSourceSearch(event.target.value)}/></label>
    {isSetlist&&<div className="composer-filter" aria-label="Content type">{[['all','All'],['songs','Songs'],['scriptures','Scriptures'],['animations','Animations']].map(([value,name])=><button key={value} aria-label={`Filter content: ${name}`} aria-pressed={sourceFilter===value} onClick={()=>setSourceFilter(value)}>{name}</button>)}</div>}
    <div className="composer-source-list">{quickPassage&&<button className="composer-source-card is-scripture-quick" onClick={()=>addPassage(scripturePresentation(quickPassage))} aria-label={`Add ${quickPassage.reference} from the Bible`}><span className="composer-source-icon"><LayoutTemplate size={18}/></span><span><strong>{quickPassage.reference} · WEB</strong><small>Bible · {quickPassage.verses.length} {quickPassage.verses.length===1?'verse':'verses'} · {quickPassage.verses[0].text.slice(0,70)}{quickPassage.verses[0].text.length>70?'…':''}</small></span><Plus size={17}/></button>}{matchingSources.map(source=><button className="composer-source-card" key={`${source.collection}:${source.row.id}`} onClick={()=>addSource(`${source.collection}:${source.row.id}`)} aria-label={`Add ${source.row.document.title} to ${label}`}><span className={`composer-source-icon ${source.collection==='songs'?'is-song':''}`}>{source.collection==='songs'?<Music2 size={18}/>:<LayoutTemplate size={18}/>}</span><span><strong>{source.row.document.title}</strong><small>{source.collection==='songs'?'Song · lyrics + chords':`${source.row.document.slides?.length||0} slides`}{sourceSearch.trim()&&searchScore(source.row.document,sourceSearch)===1&&searchSnippet(source.row.document,sourceSearch)?` · “${searchSnippet(source.row.document,sourceSearch)}”`:''}</small></span><Plus size={17}/></button>)}{!matchingSources.length&&!quickPassage&&<p className="composer-muted">{sources.length?(isSetlist?'No matching content. Type a Bible reference like John 3:16 to add verses, or use Find Scripture to search by words.':'No matching content.'):'Your saved songs and presentations will appear here. Type a Bible reference like John 3:16 to add verses.'}</p>}</div>
    <div className="composer-quick-add"><select aria-label={isSetlist?'Saved song, scripture or animation':'Saved song to add'} className={input} value={sourceKey} onChange={event=>setSourceKey(event.target.value)}><option value="">Choose saved content</option>{sources.map(source=><option key={`${source.collection}:${source.row.id}`} value={`${source.collection}:${source.row.id}`}>{contentLabel(source.collection,source.row.document)}: {source.row.document.title}</option>)}</select><button className={`${button} icon-only`} disabled={!sourceKey} aria-label={isSetlist?'Add item to service':'Add song slides'} onClick={()=>addSource()}><Plus size={18}/></button></div>
  </section>; }
  function entryTools() { return <div className="composer-entry-tools"><button className={`${button} icon-only`} disabled={!entry||selected===0} onClick={()=>move(-1)} aria-label="Move up" title="Move up"><ArrowUp size={16}/></button><button className={`${button} icon-only`} disabled={!entry||selected===entries.length-1} onClick={()=>move(1)} aria-label="Move down" title="Move down"><ArrowDown size={16}/></button><span className="composer-tool-divider"/><button className={`${button} icon-only`} disabled={!entry} onClick={duplicate} aria-label={`Duplicate ${isSetlist?'item':'slide'}`} title="Duplicate"><Copy size={16}/></button><button className={`${button} icon-only composer-remove`} disabled={!entry||(!isSetlist&&entries.length===1)} onClick={remove} aria-label={`Remove ${isSetlist?'item':'slide'}`} title="Remove"><Trash2 size={16}/></button>{undo&&<button className={button} onClick={undoRemoval} aria-label="Undo last removal"><Undo2 size={15}/>Undo</button>}</div>; }
  function closeEditor(){if(dirty||busy){setError('Save or discard your changes before returning to the list.');return;}setEditorOpen(false);setSourcesOpen(false);setSlideOptions(false);setRecord(null);setDraft(fresh());}
  function addPassage(document){try{if(editorOpen){const next=isSetlist?{...draft,items:[...draft.items,detachedScriptureItem(document)]}:{...draft,slides:[...draft.slides,...document.slides]};validate({...next,title:next.title||'Untitled'});change(next);setSelected(entries.length);}else{setDraft(document);setRecord(null);setEditorOpen(true);setDirty(true);setSelected(0);}setHelper('');setSourcesOpen(false);setSlideOptions(false);}catch(reason){setError(reason.message);}}
  function addPlan(document){try{if(editorOpen){const next=setlistDocument({...draft,title:draft.title||document.title,items:[...draft.items,...document.items]});change(next);setSelected(draft.items.length);}else{setDraft(document);setRecord(null);setEditorOpen(true);setDirty(true);setSelected(0);}setHelper('');setSourcesOpen(false);}catch(reason){setError(reason.message);}}
  function addBuiltPresentation(document){try{if(editorOpen){const next=validate({...draft,title:draft.title||document.title,slides:[...draft.slides,...document.slides]});change(next);setSelected(draft.slides.length);}else{setDraft(validate(document));setRecord(null);setEditorOpen(true);setDirty(true);setSelected(0);}setHelper('');setSlideOptions(false);}catch(reason){setError(reason.message);}}
  const contentAiTitle=isAnimation?'Build animation with AI':'Build Scripture with AI';
  const helperDialog=helper==='repair'?<BulkSongRepair library={library} onClose={()=>setHelper('')} onFinished={refresh} onBusy={setAssistantBusy}/>:helper==='bulk-background'?<BulkBackground library={library} collection={collection} section={isSetlist?'setlists':contentSection} onClose={()=>setHelper('')} onFinished={refresh} onBusy={setAssistantBusy}/>:helper==='import'?<LibraryContentImport library={library} destination={isSetlist?'services':contentSection} onClose={()=>setHelper('')} onImported={refresh} onBusy={setAssistantBusy}/>:helper==='stock'?<StockAnimations library={library} onClose={()=>setHelper('')} onSaved={refresh} onBusy={setAssistantBusy}/>:helper&&<ContentPickerDialog title={helper==='scripture'?'Find Scripture':helper==='content-ai'?contentAiTitle:'Build a service with the assistant'} busy={operationBusy||mediaBusy} locked={assistantBusy} onClose={()=>setHelper('')}>{error&&<p role="alert" className="composer-error">{error}</p>}{helper==='scripture'?<ScriptureLookup busy={operationBusy} onAdd={addPassage} actionLabel={editorOpen?'Add passage':'Create scripture slides'}/>:<ServiceAssistant purpose={helper==='content-ai'?(isAnimation?'animation':'scripture'):'service'} library={library} onBusy={setAssistantBusy} onAdd={helper==='content-ai'?addBuiltPresentation:addPlan} actionLabel={helper==='content-ai'?(editorOpen?'Add reviewed slides':isAnimation?'Open animation draft':'Open Scripture draft'):(editorOpen?'Add reviewed items to service':'Open service draft')}/>}</ContentPickerDialog>;

  if (live) return <LocalRehearsal hasParentSync rehearsal={live} library={library} onClose={() => { setLive(null); run(refresh); }} />;
  if(!editorOpen)return <section aria-label={`Local ${label} workspace`} className="service-composer">{helperDialog}<p role="status" className="composer-feedback">{message}</p>{error&&<p role="alert" className="composer-error">{error}</p>}<SavedContentList title={isSetlist?'Services':isAnimation?'Animations':'Scriptures'} singular={label} section={plural} description={isSetlist?'Your saved services, ready to reopen. Create a new service when you’re ready to build its running order.':isAnimation?'Reusable countdowns and motion slides. Open one or create a new animation.':'Your saved scripture slides. Open one to edit it, or create new scripture slides.'} extraAction={<><button className={button} disabled={!library||busy} onClick={()=>setHelper('import')}>Import</button>{!isSetlist&&!isAnimation&&<button className={button} disabled={!library||busy} onClick={()=>setHelper('scripture')}>Find verses</button>}<LibraryAiButton label={isSetlist?'Build service with AI':contentAiTitle} disabled={!library||busy} onClick={()=>setHelper(isSetlist?'assistant':'content-ai')}/><LibraryActionMenu label={`More ${label} actions`} disabled={!library||busy} items={[...(isAnimation?[{heading:'Create'},{label:'Stock countdowns & animations',icon:Clock3,onSelect:()=>setHelper('stock')},{separator:true}]:[]),{heading:'Organize'},{label:'Bulk background',icon:Palette,onSelect:()=>setHelper('bulk-background')},...(isSetlist?[{label:'Repair with local AI',icon:Wrench,onSelect:()=>setHelper('repair')}]:[])]}/></>} rows={rows} busy={!library||busy} onCreate={()=>choose(null)} onOpen={choose} onArchive={archive}/></section>;
  return <section aria-label={`Local ${label} workspace`} className={`service-composer ${isSetlist?'is-setlist':'is-presentation'}`}>{helperDialog}
    {error&&!sourcesOpen&&<p role="alert" className="composer-error">{error}</p>}<p role="status" className="composer-feedback">{message}</p>
    <div className="library-editor-navigation"><button className="composer-button library-back" disabled={busy||dirty} onClick={closeEditor}>← All {plural}</button><LibraryAiButton label={isSetlist?'Build service with AI':contentAiTitle} disabled={busy} onClick={()=>setHelper(isSetlist?'assistant':'content-ai')}/></div><div className="composer-layout">
      <aside className="composer-library" aria-label={`Your ${plural}`} >
        <div className="composer-section-heading"><h2>Your {plural}</h2><button className={`${button} icon-only`} disabled={!library||busy||dirty} onClick={()=>run(refresh)} aria-label={`Refresh ${plural}`} title="Refresh library"><RefreshCw size={15}/></button></div>
        <button className={`${button} composer-new`} disabled={!library||busy||dirty} onClick={()=>choose(null)}><Plus size={16}/>New {label}</button>
        <label className="composer-search"><Search size={15}/><input aria-label={`Search ${plural}`} placeholder="Search…" value={documentSearch} onChange={event=>setDocumentSearch(event.target.value)}/></label>
        {!rows.length&&<p className="composer-muted composer-library-empty">Your saved {plural} will appear here.</p>}
        {rows.filter(row=>(row.document.title||'Untitled').toLowerCase().includes(documentSearch.toLowerCase())).map(row=><div key={row.id} className={`composer-document ${record?.id===row.id?'is-selected':''}`}><button className="composer-document-open" disabled={busy||dirty||row.deleted} onClick={()=>choose(row)} aria-label={`Edit ${label}`}><span className="composer-document-icon">{isSetlist?<Music2 size={18}/>:<LayoutTemplate size={18}/>}</span><span><strong>{row.document.title||'Untitled'}</strong><small>{row.deleted?'Archived':isSetlist?`${row.document.items.length} items`:`${row.document.slides.length} slides`}</small></span></button><button className="composer-document-archive" disabled={busy||dirty} onClick={()=>archive(row)} aria-label={`${row.deleted?'Restore':'Archive'} ${label}`} title={row.deleted?'Restore':'Archive'}>{row.deleted?<Undo2 size={14}/>:<Trash2 size={14}/>}</button></div>)}
      </aside>
      <fieldset className="composer-editor" disabled={!library||busy}>
        <header className="composer-document-header"><div className="composer-title-wrap"><span className="composer-eyebrow">{isSetlist?'YOUR LIVE RUNNING ORDER':isAnimation?'CONTENT LIBRARY · ANIMATION':'CONTENT LIBRARY · SCRIPTURE'}</span><label><span className="composer-sr-only">{isSetlist?'Service':isAnimation?'Animation':'Scripture'} title</span><input className="composer-title" autoFocus maxLength={200} value={draft.title} placeholder={isSetlist?'Untitled service':isAnimation?'Untitled animation':'Untitled scripture'} onChange={event=>{const value=event.target.value;change(previous=>({...previous,title:value}));}}/></label><div className="composer-save-status">{dirty?<span className="composer-dirty-dot"/>:<Check size={12}/>} {busy?'Working…':dirty?'Unsaved changes':record?'Saved on this device':'Ready to create'}<span>·</span>{isSetlist?`${entries.length} items · `:''}{slideCount} slides</div></div><div className="composer-header-actions"><button className={`${button} composer-save`} onClick={()=>save()} aria-label={`Save ${label} on this device`}><Save size={16}/>Save</button><button className={`${button} composer-present`} disabled={dirty||!record} onClick={goLive} aria-label={isSetlist?'Open presenter':`Rehearse ${label}`}><Play size={16} fill="currentColor"/>{isSetlist?'Open presenter':'Rehearse'}</button></div></header>
        <ServicePackageTools serviceOnly library={library} record={record} disabled={busy||dirty||!record}/><div className="composer-document-options"><span className="composer-muted">{dirty?'Save your changes to present.':isSetlist?'This saved service is the complete running order for the presenter.':'Save this content, then add it to a service.'}</span><div>{record&&<button className="composer-text-button" onClick={()=>save(true)} aria-label={`Save ${label} as a new copy`}>Save a copy</button>}<button className="composer-text-button" disabled={!dirty} onClick={discard} aria-label={`Discard ${label} changes`}>Discard changes</button></div></div>
        <PresentationImportNotes document={draft} onChange={change}/>{isSetlist&&<section className="service-background-tools" aria-label="Service background"><div><h3>Service background</h3><p>Choose one look for every cue in this service, including content you add later. Your original library content stays intact.</p></div><LocalBackgroundPicker style={draft.background_style||draft.items[0]?.slides[0]?.style||motionBackground()} disabled={busy} onBusyChange={setMediaBusy} onChange={style=>change(previous=>serviceBackground(previous,style))}/></section>}<div className="composer-workbench">
          <section className="composer-sequence"><div className="composer-section-heading"><h3>{isSetlist?'Presenter running order':'Slides'}</h3><span className="composer-count">{entries.length}</span></div>
            {!isSetlist&&<div className="composer-add-slides"><button className={button} disabled={entries.length>=500} onClick={()=>setSlideOptions(true)}><Plus size={15}/>Add slide</button></div>}
            <ol aria-label={isSetlist?'Service order':'Slide order'} className="composer-sequence-list">{entries.map((value,index)=><li key={value.id} draggable={!busy} onDragStart={event=>{event.dataTransfer.setData('application/x-lucent-entry',value.id);event.dataTransfer.effectAllowed='move';}} onDragOver={event=>event.preventDefault()} onDrop={event=>dropEntry(event,index)}><button aria-pressed={selected===index} className={`composer-sequence-card ${selected===index?'is-selected':''}`} onClick={()=>{setSelected(index);setPreviewPage(0);}}><span className="composer-card-image"><LocalSlideOutput content={formatSlideContent(isSetlist?value.slides[0]:value)} appearance={(isSetlist?value.slides[0]:value)?.style} blank={(isSetlist?value.slides[0]:value)?.type==='blank'} thumbnail animate={false}/></span><span className="composer-card-caption"><span className="composer-sequence-number">{String(index+1).padStart(2,'0')}</span><span><strong>{isSetlist?value.title:value.label||'Text'}</strong><small>{isSetlist?`${value.slides.length} slides · ${snapshotContentLabel(value)}`:value.type==='countdown'?'Countdown':value.type==='blank'?'Black screen':value.content?.split('\n')[0]||'Click to add text'}</small></span><GripVertical size={15} className="composer-grip"/></span></button></li>)}</ol>
            {isSetlist&&!entries.length&&<div className="composer-empty"><span className="composer-empty-icon"><Music2 size={26}/></span><h3>Your service starts here</h3><p>Choose Add content to select songs, scriptures and animations. Everything you add appears in this service’s running order.</p></div>}
            {entryTools()}
            {isSetlist&&<button className={`${button} composer-new`} onClick={openSources}><Plus size={16}/>Add content</button>}
          </section>
          <section className="composer-stage">
            {isSetlist&&<section className="presenter-plan" aria-label="What the presenter will show"><div><span className="composer-eyebrow">WHAT THE PRESENTER WILL SHOW</span><h3>{draft.title||'Your service'}</h3><p>{slideCount?`${entries.length} items · ${slideCount} cues, in the order below`:'Add content to build your live running order.'}</p></div><div className="presenter-plan-outputs"><span><b>Displays 1 + 2</b>Audience lyrics &amp; slides</span><span><b>Optional display 3</b>Matching lyrics + chords</span></div><small>{dirty?'Unsaved changes · save before opening the presenter.':'Open presenter to preview and run this service. Outputs start black until you show a cue.'}</small></section>}

            {!isSetlist&&<SlideOverview slides={overviewSlides} selectedIndex={selected} onSelect={setSelected} label={isAnimation?"All animation slides":"All scripture slides"}/>}
            {isSetlist?<><SlideOverview slides={overviewSlides} label="All service slides" selectedIndex={selectedOverview} onSelect={index=>{const slide=overviewSlides[index];setSelected(slide.itemIndex);setPreviewPage(slide.pageIndex);}}/>{entry&&<div className="composer-setlist-selection"><div className="composer-stage-heading"><span>{entry.title}</span><span className="composer-preview-label">PREPARED COPY</span></div><p className="composer-muted">{entry.slides.length} saved slides. Library edits won’t change this service.</p>{!entry.detached&&<button className="composer-text-button" onClick={updateSnapshot} aria-label="Update selected item from library"><RefreshCw size={13}/>Get latest library version</button>}<section className="composer-notes"><label htmlFor="local-operator-notes">Private notes <span>Only you can see these</span></label><textarea id="local-operator-notes" aria-label="Operator notes (never sent to audience)" className={input} maxLength={2000} rows={2} value={entry.operator_notes} onChange={event=>updateEntry({operator_notes:event.target.value})}/></section></div>}</>:previewSlide?<><div className="composer-stage-heading"><span>{isSetlist?entry.title:'Slide canvas'}</span><span className="composer-preview-label">PREVIEW · NOT LIVE</span></div>
              <div className="composer-canvas" aria-label="Local slide preview"><div className="composer-render"><LocalSlideOutput content={formatSlideContent(previewSlide)} appearance={{...previewSlide.style,cue_key:previewSlide.id}} blank={previewSlide.type==='blank'}/></div>
                {!isSetlist&&entry.type!=='blank'&&<div className="composer-canvas-edit" style={{color:entry.style.text_color,backgroundColor:entry.style.background_media?'transparent':entry.style.background_color,textAlign:entry.style.text_align,containerType:'inline-size'}}><textarea ref={textEditor} aria-label="Slide text" rows={Math.min(12,Math.max(1,entry.content.split('\n').length))} maxLength={entry.type==='countdown'?1950:2000} value={entry.content} placeholder={entry.type==='countdown'?'Service begins in':'Click to add your text'} style={{textAlign:entry.style.text_align,fontSize:`${entry.style.font_px/12.8}cqw`}} onChange={event=>updateEntry({content:event.target.value})}/></div>}
                {!isSetlist&&!entry.content&&entry.type==='text'&&<span className="composer-canvas-hint">Click to add your text</span>}
              </div>
              {isSetlist?<><div className="composer-preview-navigation"><button className={`${button} icon-only`} aria-label="Previous preview slide" disabled={previewPage===0} onClick={()=>setPreviewPage(value=>value-1)}><ChevronLeft size={17}/></button><span>Slide {previewPage+1} of {previewSlides.length}</span><button className={`${button} icon-only`} aria-label="Next preview slide" disabled={previewPage>=previewSlides.length-1} onClick={()=>setPreviewPage(value=>value+1)}><ChevronRight size={17}/></button></div><div className="composer-preview-strip" aria-label="Selected item slides">{previewSlides.map((value,index)=><button key={value.id} aria-label={`Preview service slide ${index+1}`} aria-pressed={previewPage===index} onClick={()=>setPreviewPage(index)}><LocalSlideOutput content={formatSlideContent(value)} appearance={value.style} blank={value.type==='blank'} thumbnail animate={false}/><span>{index+1}</span></button>)}</div><p className="composer-muted">Prepared copy · library edits won’t change this service.</p>{entry.detached?<p className="composer-muted">Saved from your live service.</p>:<button className="composer-text-button" onClick={updateSnapshot} aria-label="Update selected item from library"><RefreshCw size={13}/>Get latest library version</button>}</>:<div className="composer-canvas-caption"><span>{entry.type==='countdown'?'Countdown starts when you show this slide.':'Click the slide to edit its text.'}</span><span>16:9</span></div>}
              <section className="composer-notes"><label htmlFor="local-operator-notes">Private notes <span>Only you can see these</span></label><textarea id="local-operator-notes" aria-label="Operator notes (never sent to audience)" className={input} maxLength={2000} rows={2} value={entry.operator_notes} placeholder="A reminder for the team…" onChange={event=>updateEntry({operator_notes:event.target.value})}/></section>
            </>:<div className="composer-stage-empty"><LayoutTemplate size={42}/><h3>See your service take shape</h3><p>Add an item to preview its slides here.</p></div>}
          </section>
          {!isSetlist&&entry&&<aside className="composer-inspector" aria-label="Slide design"><div className="composer-section-heading"><h3>Design</h3><Sparkles size={16}/></div>
            <label>Slide name<input aria-label="Slide label" className={input} maxLength={200} value={entry.label} onChange={event=>updateEntry({label:event.target.value})}/></label>
            <label>Slide type<select aria-label="Slide type" className={input} value={entry.type} onChange={event=>updateEntry({type:event.target.value,...(event.target.value==='countdown'?{countdown_seconds:entry.countdown_seconds||300}:{})})}><option value="text">Text</option><option value="blank">Blank</option><option value="countdown">Countdown</option></select></label>
            {entry.type==='countdown'&&<label>Duration (minutes)<input aria-label="Countdown minutes" type="number" min={1/60} max="120" step={1/60} className={input} value={(entry.countdown_seconds||300)/60} onChange={event=>{const value=Number(event.target.value);if(Number.isFinite(value)&&value>=1/60&&value<=120)updateEntry({countdown_seconds:Math.round(value*60)});}}/></label>}
            <LocalBackgroundPicker key={entry.id} onBusyChange={setMediaBusy} style={entry.style} disabled={busy} onChange={style=>updateEntry({style})}/><button className="composer-text-button" onClick={()=>change(previous=>({...previous,slides:previous.slides.map(slide=>({...slide,style:structuredClone(entry.style)}))}))}>Apply design to all slides</button><div><h4>Look & feel</h4><div className="composer-looks">{looks.map(look=><button key={look.name} aria-label={`Apply ${look.name} look`} onClick={()=>updateEntry({style:{background_color:look.background_color,text_color:look.text_color}})}><span style={{background:look.background_color,color:look.text_color}}>Aa</span><small>{look.name}</small></button>)}</div></div>
            <div className="composer-color-row"><label>Background<input aria-label="Slide background" type="color" value={entry.style.background_color} onChange={event=>updateEntry({style:{background_color:event.target.value}})}/></label><label>Text<input aria-label="Slide text color" type="color" value={entry.style.text_color} onChange={event=>updateEntry({style:{text_color:event.target.value}})}/></label></div>
            <label>Moving background<select aria-label="Moving background" className={input} value={entry.style.background_motion||'none'} onChange={event=>updateEntry({style:{background_motion:event.target.value}})}><option value="none">Still color</option><option value="aurora">Aurora</option><option value="waves">Soft waves</option><option value="particles">Drifting lights</option>{MOTIONS.filter(item=>!['aurora','waves','particles'].includes(item.id)).map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
            <label>Slide transition<select aria-label="Slide transition" className={input} value={entry.style.transition||'none'} onChange={event=>updateEntry({style:{transition:event.target.value}})}><option value="none">Cut</option><option value="fade">Fade</option><option value="rise">Rise</option><option value="zoom">Gentle zoom</option></select></label>
            <div className="composer-text-style"><label>Size<select aria-label="Text size" className={input} value={entry.style.font_px} onChange={event=>updateEntry({style:{font_px:Number(event.target.value)}})}>{[24,32,48,64,80,96,...([24,32,48,64,80,96].includes(entry.style.font_px)?[]:[entry.style.font_px])].map(size=><option key={size} value={size}>{size}</option>)}</select></label><label>Align<select aria-label="Alignment" className={input} value={entry.style.text_align} onChange={event=>updateEntry({style:{text_align:event.target.value}})}>{['left','center','right'].map(value=><option key={value} value={value}>{value}</option>)}</select></label></div>
            <label>Display 3 · lyrics + chords<textarea id="local-musician-text" aria-label="Lyrics + chords for display 3 (optional)" disabled={entry.type==='countdown'} className={input} maxLength={2000} rows={3} value={entry.musician_text||''} placeholder="Leave empty to match the lyrics" onChange={event=>updateEntry({musician_text:event.target.value})}/></label>
            <button className={button} onClick={openSources}><Plus size={15}/>Add song pages</button>
          </aside>}
        </div>
      </fieldset>
    </div>
    {sourcesOpen&&!helper&&<ContentPickerDialog title={isSetlist?'Add content to service':'Add song pages'} busy={busy} onClose={()=>setSourcesOpen(false)}>{error&&<p role="alert" className="composer-error">{error}</p>}{isSetlist&&<div className="composer-actions"><button className={button} onClick={()=>setHelper('scripture')}>Find Scripture</button><button className={button} onClick={()=>setHelper('assistant')}>Build with assistant</button></div>}{sourceShelf()}</ContentPickerDialog>}
    {slideOptions&&!helper&&<ContentPickerDialog title="Add a slide" busy={busy} onClose={()=>setSlideOptions(false)}><div className="slide-type-choices">{!isAnimation&&<button className={button} onClick={()=>setHelper('scripture')}>Find Scripture passage</button>}<button className={button} onClick={()=>addSlide('text')} aria-label="Add text slide"><LayoutTemplate size={23}/><strong>{isAnimation?'Motion slide':'Scripture text'}</strong><span>{isAnimation?'Text with an offline moving background':'Add your own scripture text'}</span></button>{isAnimation&&<button className={button} onClick={()=>addSlide('countdown')} aria-label="Add countdown slide"><Clock3 size={23}/><strong>Countdown</strong><span>A timer that starts when shown</span></button>}<button className={button} onClick={()=>addSlide('blank')} aria-label="Add blank slide"><span className="composer-blank-icon"/><strong>Blank slide</strong><span>Clear the audience output</span></button></div></ContentPickerDialog>}
  </section>;
}
