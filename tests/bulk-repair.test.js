import test from 'node:test';import assert from 'node:assert/strict';import {createRequire} from 'node:module';
import {createLocalLibrary} from '../src/lib/local-library/repository.js';
import {createLibrarySync} from '../src/lib/library-sync.js';
import {inspectOfficeSongBytes} from '../src/lib/office-song-import-core.js';import {recoverOfficeVisuals} from '../src/lib/office-visual-recovery.js';
import {repairImportedService} from '../src/lib/service-repair.js';
import {repairSong,repairChartIndex,removeSongHeaders,reflowChart} from '../src/lib/song-repair.js';
import {applyBackground,repairImportedLibrary,validateRepairApproval,undoMaintenanceBatch} from '../src/lib/bulk-maintenance.js';
import {copySongLyricDeck} from '../src/lib/local-library/song-lyric-deck.js';import {buildSongRehearsal} from '../src/lib/local-library/song-presentation.js';
import {motionBackground} from '../src/lib/motion-catalog.js';import {stripChordsFromLyrics} from '../src/lib/song-import.js';import {fitSlideText} from '../src/lib/slide-text-layout.js';
import {prepareSong} from '../src/lib/song-verification.js';
import {repairDeck,repairLyrics,repairCharts} from './fixtures/repair-exports.mjs';
const {schemaForPurpose,systemInstructions}=createRequire(import.meta.url)('../server/assistant.cjs');
function memory(){let records=new Map(),pending=Promise.resolve(),fail='';const driver={transaction(mode,work){const next=pending.then(async()=>{const copy=structuredClone(records);const result=await work({get:async key=>copy.get(key),getAll:async()=>[...copy.values()],put:async row=>{if(fail&&row.collection===fail)throw new DOMException('Synthetic quota failure','QuotaExceededError');copy.set(row.key,structuredClone(row));}});if(mode==='readwrite')records=copy;return result;});pending=next.catch(()=>{});return next;}};return {library:createLocalLibrary(driver),fail:value=>fail=value};}
const chart=(title='Synthetic Repair Song')=>({title,sections:repairLyrics.map((lyrics,i)=>({label:i?'Chorus':'Verse',lyrics,musician_text:repairCharts[i]})),lucent_import_layout:1});
function deck(){return {title:'Synthetic Repair Song',sections:[{label:'Chart',lyrics:'',musician_text:''}],lyric_deck:{schemaVersion:1,slides:repairLyrics.map((lyrics,i)=>({label:`Slide ${i+1}`,lyrics:'Synthetic Repair Song\n'+lyrics,musician_text:'',blank:false}))},import_review:{schemaVersion:1,reviewed:false,issues:[],heldSlides:[],verification:{status:'attention'}}};}
const parsed=options=>{const bytes=repairDeck(options);return recoverOfficeVisuals(bytes,inspectOfficeSongBytes(bytes,'Synthetic Repair Song.pptx'));};
test('atomic repair save keeps an exact original and rollback protects against quota failures and stale writers',async()=>{
 const{library,fail}=memory(),old=await library.save('songs','one',chart(),{expectedRevision:0});fail('songs');await assert.rejects(library.saveWithRestorePoint('songs','one',{...old.document,title:'Changed'},{expectedRevision:1,batchId:'batch'}),/quota/);assert.deepEqual(await library.get('songs','one'),old);assert.equal((await library.list('restorepoints')).length,0);fail('');
 await assert.rejects(library.saveWithRestorePoint('songs','one',old.document,{expectedRevision:0,batchId:'batch'}),{name:'RevisionConflictError'});const saved=await library.saveWithRestorePoint('songs','one',{...old.document,title:'Changed'},{expectedRevision:1,batchId:'batch'});assert.deepEqual(saved.restorePoint.document.original,old);assert.equal((await library.list('restorepoints')).length,1);
 const restored=await library.restorePoint(saved.restorePoint.id);assert.deepEqual(restored.document,old.document);assert.equal((await library.list('restorepoints')).length,0);
});
test('undo never replaces later edits; originals are included in portable document backups',async()=>{
 const{library}=memory(),old=await library.save('songs','one',chart(),{expectedRevision:0});await library.saveWithRestorePoint('songs','one',{...old.document,title:'Bulk edit'},{expectedRevision:1,batchId:'batch'});await library.save('songs','one',{...old.document,title:'Later personal edit'},{expectedRevision:2});const report=await undoMaintenanceBatch(library,'batch');assert.equal(report.restored,0);assert.equal(report.errors.length,1);assert.equal((await library.get('songs','one')).document.title,'Later personal edit');
 const backup=await library.exportBackupFiles(),fresh=memory().library;await fresh.restoreIntoEmptyLibrary(backup);assert.equal((await fresh.list('restorepoints')).length,1);assert.deepEqual((await fresh.list('restorepoints'))[0].document.original,old);
});
test('restore points remain local and never enter the hub sync or keep it permanently retrying',async()=>{
 const{library}=memory(),old=await library.save('songs','one',chart(),{expectedRevision:0});await library.saveWithRestorePoint('songs','one',old.document,{expectedRevision:1,batchId:'batch'});const calls=[],storage=new Map(),sync=createLibrarySync({library,storage:{getItem:key=>storage.get(key),setItem:(key,value)=>storage.set(key,value)},request:async(operation,args)=>{calls.push({operation,args});return operation==='inventory'?{hubId:'a'.repeat(64),records:[]}:{version:1};}});await sync.sync();assert.equal(calls.filter(call=>call.operation==='document.put').length,1);assert.ok(calls.every(call=>call.args?.collection!=='restorepoints'));sync.stop();
});
test('embedded and inherited backgrounds recover in original slide order with one owned raster asset',()=>{
 for(const inherit of [false,true]){const source=parsed({inherit});assert.equal(source.slides[0].sourcePart,'ppt/slides/slide9.xml');assert.equal(source.slides[1].sourcePart,'ppt/slides/slide2.xml');assert.equal(source.backgroundAssets.length,1);assert.equal(source.backgroundAssets[0].type,'image/png');assert.equal(source.slides[0].sourceBackground.asset,'ppt/media/original.png');}
 const external=parsed({external:true});assert.equal(external.backgroundAssets.length,0);assert.equal(external.slides[0].sourceBackground.unsupported,true);assert.doesNotMatch(JSON.stringify(external.slides.map(page=>page.blocks)),/PRIVATE/);
});
test('only source-proven title boxes are removed; title-only pages and real body lyrics stay intact',()=>{
 const original=deck(),result=removeSongHeaders(original,parsed());assert.equal(result.removed,2);assert.equal(result.document.lyric_deck.slides[0].lyrics,repairLyrics[0]);assert.match(original.lyric_deck.slides[0].lyrics,/Synthetic Repair Song/);
 const body=removeSongHeaders(original,parsed({bodyOnly:true}));assert.equal(body.removed,0);assert.equal(body.uncertain,2);
 const titleOnly=deck();titleOnly.lyric_deck.slides[0].lyrics=titleOnly.title;assert.equal(removeSongHeaders(titleOnly,parsed()).removed,1);
});
test('repairs link exact same-song charts and refuse ambiguous variants or a different title',()=>{
 const source=parsed(),matching={id:'chart',document:chart()},index=repairChartIndex([matching]);const fixed=repairSong(deck(),{source,index});assert.equal(fixed.removed,2);assert.equal(fixed.linked,2);assert.equal(fixed.document.import_review.verification.status,'ready');assert.equal(fixed.document.lyric_deck.slides[0].musician_text,repairCharts[0]);
 const different={document:chart('Different song')};assert.equal(repairSong(deck(),{source,index:repairChartIndex([different])}).linked,0);const alternative=chart();alternative.sections[0].musician_text='[D]'+repairLyrics[0];assert.equal(repairSong(deck(),{source,index:repairChartIndex([matching,{document:alternative}])}).linked,1);
});
test('wide charts reflow at word boundaries with exact chord anchors; uncertain diagrams are not rewritten',()=>{
 const lyrics='Synthetic morning words '.repeat(12).trim(),chart='C'+(' '.repeat(69))+'G\n'+lyrics,wrapped=reflowChart(lyrics,chart);assert.ok(wrapped);assert.equal(wrapped.map(page=>page.lyrics).join(' '),lyrics);assert.equal((wrapped.map(page=>page.musician_text).join('\n').match(/\[[^\]]+\]/g)||[]).join(','),'[C],[G]');assert.ok(wrapped.every(page=>fitSlideText(page.musician_text,{musician:true}).fits));assert.equal(reflowChart(lyrics,'Unknown diagram\n'+lyrics),null);
 assert.equal(reflowChart(lyrics,'C\n[F]'+lyrics),null);assert.equal(stripChordsFromLyrics(wrapped[0].musician_text),wrapped[0].lyrics);
});
test('a bounded AI plan selects verified edits, rejects invented IDs and cannot inject rewritten text',()=>{
 const candidates=[{planId:'r1'},{planId:'r2'}];assert.deepEqual([...validateRepairApproval({approvedIds:['r1']},candidates)],['r1']);for(const value of [{approvedIds:['r3']},{approvedIds:['r1','r1']},{approvedIds:'r1'},null])assert.throws(()=>validateRepairApproval(value,candidates));assert.deepEqual(schemaForPurpose('import-repair').required,['approvedIds']);assert.match(systemInstructions('import-repair'),/Never output lyrics/);
});
test('AI errors and a stopped batch retain originals; retry commits only safe plans with persistent undo',async()=>{
 const {library}=memory();await library.save('songs','chart',chart(),{expectedRevision:0});const original=await library.save('songs','deck',deck(),{expectedRevision:0}),source=parsed(),file={name:'Synthetic.pptx',size:1,arrayBuffer:async()=>new Uint8Array([0]).buffer};const hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',new Uint8Array([0])))].map(n=>n.toString(16).padStart(2,'0')).join('');source.source={sha256:hash};const updated=await library.save('songs','deck',{...original.document,import_sources:[{sha256:hash,kind:'deck',name:file.name}]},{expectedRevision:1});
 const options={files:[file],reader:async()=>source,request:async()=>{throw Error('Synthetic local model failure');}};let report=await repairImportedLibrary(library,options);assert.ok(report.errors.length);assert.deepEqual(await library.get('songs','deck'),updated);assert.equal((await library.list('restorepoints')).length,0);
 report=await repairImportedLibrary(library,{...options,request:async(_operation,args)=>({approvedIds:JSON.parse(args.prompt).candidates.map(item=>item.id)})});assert.equal(report.changed,1);assert.equal(report.ready,1);assert.equal((await library.list('restorepoints')).length,1);assert.equal((await library.get('songs','deck')).document.lyric_deck.slides[0].lyrics,repairLyrics[0]);
 const again=await repairImportedLibrary(library,{...options,request:async()=>{throw Error('Should not request AI again');}});assert.equal(again.changed,0);
});
test('bulk backgrounds preserve words, timer durations and order while clearing old imported image overrides',()=>{
 const song=deck();song.background_style={font_px:64,text_align:'left'};song.lyric_deck.slides[0].background_style={background_color:'#ffffff'};const changed=applyBackground(song,'songs',motionBackground('teal-orbits'));assert.equal(changed.background_style.font_px,64);assert.equal(changed.lyric_deck.slides[0].background_style,undefined);assert.deepEqual(changed.lyric_deck.slides.map(page=>page.lyrics),song.lyric_deck.slides.map(page=>page.lyrics));
 const presentation={slides:[{type:'countdown',countdown_seconds:30,content:'Synthetic timer',style:{font_px:64,text_align:'left'}}]},result=applyBackground(presentation,'presentations',motionBackground());assert.equal(result.slides[0].countdown_seconds,30);assert.equal(result.slides[0].style.font_px,64);assert.equal(presentation.slides[0].style.background_motion,undefined);
});
test('per-slide recovered appearances survive save/reopen and never put charts or notes in audience lyrics',()=>{
 const doc=chart();doc.lyric_deck=copySongLyricDeck({...deck().lyric_deck,slides:deck().lyric_deck.slides.map(page=>({...page,background_style:{background_color:'#123456',background_motion:'waves'},source_number:1}))});const run=buildSongRehearsal(doc,[0]);assert.equal(run.slides[0].style.background_color,'#123456');assert.equal(run.slides[0].style.background_motion,'waves');assert.doesNotMatch(run.slides[0].content,/\[C\]|PRIVATE/);
});
test('empty source cue is safe black but image-only or hidden pages remain flagged',()=>{
 const base={...chart(),import_review:{schemaVersion:1,heldSlides:[{reason:'Blank slide: keep a blank cue.',lyrics:''}]}};assert.equal(repairSong(base).document.import_review.verification.status,'ready');base.import_review.heldSlides[0].reason='Image: no editable lyrics found.';assert.equal(repairSong(base).document.import_review.verification.held,1);
});

test('rechecking a repaired library retains unresolved heading and background notes until explicitly fixed',()=>{
 const doc=chart();doc.import_review={schemaVersion:1,repair:{version:1,uncertainHeaders:1,backgroundIssues:1},heldSlides:[{reason:'Blank slide: keep a blank cue.',lyrics:''}]};
 const checked=prepareSong(doc).document.import_review.verification;assert.equal(checked.headers,1);assert.equal(checked.backgrounds,1);assert.equal(checked.held,0);assert.equal(checked.status,'attention');
 const painted=applyBackground(doc,'songs',motionBackground());assert.equal(prepareSong(painted).document.import_review.verification.backgrounds,0);assert.equal(painted.import_review.repair.uncertainHeaders,1);
});

 test('imported service repair fixes known song headings in the running order while preserving references, notes and originals',()=>{
 const source=parsed(),song=deck();const document={kind:'local-setlist',schemaVersion:1,title:'12 7 26',items:[{id:'item',title:'Imported service',sourceCollection:'presentations',sourceId:'source',sourceRevision:1,operator_notes:'PRIVATE NOTE',slides:song.lyric_deck.slides.map((page,i)=>({id:'p'+i,type:'text',content:page.lyrics,musician_text:'',label:page.label,operator_notes:'',style:motionBackground()}))}],import_review:{heldSlides:[]}};
 const result=repairImportedService(document,{source,index:repairChartIndex([{document:chart()}]),knownTitles:new Set(['synthetic repair song'])});assert.equal(result.removed,2);assert.equal(result.linked,2);assert.equal(result.document.items[0].slides[0].content,repairLyrics[0]);assert.equal(result.document.items[0].operator_notes,'PRIVATE NOTE');assert.match(document.items[0].slides[0].content,/Synthetic Repair Song/);assert.equal(result.document.import_review.verification.status,'ready');
 const scripture=structuredClone(source);scripture.slides[0].blocks[0].text='John 3:16';document.items[0].slides[0].content='John 3:16\nSynthetic scripture reading';assert.equal(repairImportedService(document,{source:scripture,knownTitles:new Set(['john 3 16'])}).document.items[0].slides[0].content,document.items[0].slides[0].content);
 });

test('new dated service imports without an archived-song link are included in bulk repair',async()=>{
 const{library}=memory();await library.save('songs','chart',chart(),{expectedRevision:0});const file={name:'12 7 26.pptx',size:1,arrayBuffer:async()=>new Uint8Array([1]).buffer},hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',new Uint8Array([1])))].map(n=>n.toString(16).padStart(2,'0')).join(''),source=parsed();source.source={sha256:hash};
 const service={kind:'local-setlist',schemaVersion:1,title:'12 7 26',import_sources:[{kind:'deck',sha256:hash,name:file.name}],items:[{id:'item',title:'Original service',sourceCollection:'presentations',sourceId:'source',sourceRevision:1,operator_notes:'',slides:deck().lyric_deck.slides.map((page,i)=>({id:'p'+i,type:'text',content:page.lyrics,musician_text:'',label:page.label,operator_notes:'',style:motionBackground()}))}]};
 const original=await library.save('setlists','service',service,{expectedRevision:0}),report=await repairImportedLibrary(library,{files:[file],reader:async()=>source,useAI:false});assert.equal(report.servicesChanged,1);assert.equal((await library.get('setlists','service')).document.items[0].slides[0].content,repairLyrics[0]);assert.deepEqual((await library.list('restorepoints'))[0].document.original,original);
});

test('undoing a later batch allows an earlier undo only when the complete current content matches that batch result',async()=>{
 const{library}=memory(),old=await library.save('songs','one',chart(),{expectedRevision:0});const repair=await library.saveWithRestorePoint('songs','one',{...old.document,title:'Repaired'},{expectedRevision:1,batchId:'repair'});const background=await library.saveWithRestorePoint('songs','one',{...repair.record.document,background_style:motionBackground()},{expectedRevision:2,batchId:'background'});await library.restorePoint(background.restorePoint.id);await library.restorePoint(repair.restorePoint.id);assert.deepEqual((await library.get('songs','one')).document,old.document);
});

test('a real lyric beginning with its song title survives repeated repair, save/reopen and source-free repair',()=>{
 const source=parsed(),body='Synthetic Repair Song\nThese are original lyric words';source.slides[0].blocks[1].text=body;const doc=deck();doc.lyric_deck.slides[0].lyrics=doc.title+'\n'+body;
 const first=repairSong(doc,{source});assert.equal(first.document.lyric_deck.slides[0].lyrics,body);const reopened={...first.document,lyric_deck:copySongLyricDeck(first.document.lyric_deck)};
 assert.equal(repairSong(reopened,{source}).document.lyric_deck.slides[0].lyrics,body);assert.equal(repairSong(reopened).document.lyric_deck.slides[0].lyrics,body);
 // A preview.9 repair has no per-page marker yet. Match the source body before touching it.
 delete reopened.lyric_deck.slides[0].metadata_title_removed;assert.equal(repairSong(reopened,{source}).document.lyric_deck.slides[0].lyrics,body);
});

test('removing an audience metadata heading never removes a title-matching lyric from an already clean chart',()=>{
 const source=parsed(),body='Synthetic Repair Song\nThese are original lyric words';source.slides[0].blocks[1].text=body;const doc=deck();doc.lyric_deck.slides[0].lyrics=doc.title+'\n'+body;doc.lyric_deck.slides[0].musician_text='[C]Synthetic Repair Song\nThese are original lyric words';
 const fixed=repairSong(doc,{source});assert.equal(fixed.document.lyric_deck.slides[0].lyrics,body);assert.equal(fixed.document.lyric_deck.slides[0].musician_text,doc.lyric_deck.slides[0].musician_text);
});
test('an earlier split service body keeps title-matching lyric lines on every continued cue',()=>{
 const source=parsed(),body='Synthetic Repair Song\nThese are original lyric words\nSynthetic Repair Song\nHere are more original words';source.slides[0].blocks[1].text=body;
 const document={kind:'local-setlist',schemaVersion:1,title:'12 7 26',items:[{id:'item',title:'Imported service',sourceCollection:'presentations',sourceId:'source',sourceRevision:1,operator_notes:'',slides:[{id:'one',type:'text',content:body.split('\n').slice(0,2).join('\n'),musician_text:'',label:'Synthetic Repair Song • Slide 1',source_number:1,source_song:true,operator_notes:'',style:motionBackground()},{id:'two',type:'text',content:body.split('\n').slice(2).join('\n'),musician_text:'',label:'Synthetic Repair Song • Slide 1 · continued 2',source_number:1,source_song:true,operator_notes:'',style:motionBackground()}]}],import_review:{repair:{version:1,removedHeaders:1},heldSlides:[]}};
 const options={source,knownTitles:new Set(['synthetic repair song'])},first=repairImportedService(document,options);assert.equal(first.removed,0);assert.equal(first.document.items[0].slides.map(page=>page.content).join('\n'),body);assert.ok(first.document.items[0].slides.every(page=>page.metadata_title_removed));const again=repairImportedService(first.document,options);assert.equal(again.removed,0);assert.equal(again.document.items[0].slides.map(page=>page.content).join('\n'),body);
});
