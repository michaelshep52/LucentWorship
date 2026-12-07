import test from 'node:test';
import assert from 'node:assert/strict';
import {createLocalLibrary} from '../src/lib/local-library/repository.js';
import {serviceDateTitle} from '../src/lib/service-date.js';
import {datedServiceDocument,prepareLibrary} from '../src/lib/library-preparation.js';
import {chartIndex,prepareSong,readablePages} from '../src/lib/song-verification.js';
import {newLocalSetlist,newLocalSlide,serviceBackground,localServiceRun} from '../src/lib/local-library/service-documents.js';
import {linkedDisplayFrames} from '../src/lib/linked-displays.js';
import {readLibraryFile,saveLibraryFile} from '../src/lib/library-file-import.js';
import {motionBackground,MOTION_BACKGROUNDS} from '../src/lib/motion-catalog.js';
import {STOCK_ANIMATIONS,stockAnimation} from '../src/lib/animation-catalog.js';
import {normalizeAudienceStyle} from '../src/lib/audience-style.js';
import {commitBulkSongs} from '../src/lib/bulk-song-commit.js';
import {inspectSongExportFile} from '../src/lib/song-export-file.js';
import {officeZip,pptxParts,docxParts,wordParagraph} from './fixtures/office-exports.mjs';

function memory(){let rows=new Map(),pending=Promise.resolve();return createLocalLibrary({transaction(mode,work){const next=pending.then(async()=>{const copy=structuredClone(rows);const result=await work({get:async key=>copy.get(key),getAll:async()=>[...copy.values()],put:async row=>copy.set(row.key,structuredClone(row))});if(mode==='readwrite')rows=copy;return result;});pending=next.catch(()=>{});return next;}});}
const file=(name,bytes)=>({name,size:bytes.length,arrayBuffer:async()=>bytes.slice().buffer,text:async()=>new TextDecoder().decode(bytes)});
const song=(title='Synthetic morning')=>({title,sections:[{label:'Verse',lyrics:'Synthetic morning fills this room',musician_text:'  C      G\nSynthetic morning fills this room'},{label:'Chorus',lyrics:'We bring our synthetic hope today',musician_text:'[F]We bring our synthetic hope [C]today'}],lucent_import_layout:1,lucent_rehearsal_order:'1,2,1',import_review:{schemaVersion:1,reviewed:false,sourceChart:'Original source kept'}});
const row=(document,id='song',revision=1)=>({id,revision,document});

test('only valid calendar-only titles are classified as dated services',()=>{
 for(const title of ['12 7 26','12/07/2026','2026-12-07','Sunday: 12.7.26','12 7 26 (imported copy 2)','12 7 26 PM','12 7 26 Easter Sunday'])assert.equal(serviceDateTitle(title),'2026-12-07');
 for(const title of ['Psalm 23','10,000 Reasons','2 30 26','13 1 26','2026-1-100','12 7 26 reprise'])assert.equal(serviceDateTitle(title),null);
});
test('dated service conversion retains an arranged repeat and private recovery metadata',()=>{
 const doc=datedServiceDocument(row(song('12 7 26')));
 assert.equal(doc.service_date,'2026-12-07');assert.equal(doc.imported_song_id,'song');
 assert.deepEqual(doc.items[0].slides.map(page=>page.content),[song().sections[0].lyrics,song().sections[1].lyrics,song().sections[0].lyrics]);
 const run=localServiceRun('setlists',doc),frames=linkedDisplayFrames(run.slides[0],false);
 assert.doesNotMatch(frames.audience.content,/\[C\]|  C/);assert.match(frames.aux.content,/ C/);assert.equal(doc.import_review.sourceChart,'Original source kept');
});
test('atomic date move refuses stale revisions, keeps existing services, archives source, resumes idempotently',async()=>{
 const library=memory(),source=await library.save('songs','source',song('12 7 26'),{expectedRevision:0});
 const original=await library.save('setlists','old',{...newLocalSetlist(),title:'Keep my original service'},{expectedRevision:0});
 const target=datedServiceDocument(source),before=await library.snapshot();
 await assert.rejects(library.moveSongToService('source','new',target,{expectedRevision:0}),{name:'RevisionConflictError'});assert.deepEqual(await library.snapshot(),before);
 const moved=await library.moveSongToService('source','new',target,{expectedRevision:1});assert.equal(moved.source.deleted,true);assert.equal(moved.service.document.items[0].slides.length,3);
 const repeated=await library.moveSongToService('source','new',target,{expectedRevision:1});assert.deepEqual(repeated,moved);assert.deepEqual(await library.get('setlists','old'),original);
 assert.equal((await library.list('songs')).length,0);assert.equal((await library.list('songs',{includeDeleted:true})).length,1);
});
test('batch verification moves dates and preserves personal edits, failed commits and resumability',async()=>{
 const library=memory();await library.save('songs','date',song('12 7 26'),{expectedRevision:0});await library.save('songs','ready',song(),{expectedRevision:0});
 const personal=await library.save('songs','personal',{...song('Personally edited'),import_review:{schemaVersion:1,reviewed:true}},{expectedRevision:0});
 const report=await prepareLibrary(library,{motion:true});assert.equal(report.services,1);assert.equal(report.ready,1);assert.equal(report.failures.length,0);
 assert.deepEqual(await library.get('songs','personal'),personal);assert.equal((await library.get('songs','ready')).document.background_style.background_motion,'aurora');
 const again=await prepareLibrary(library);assert.equal(again.services,0);assert.equal((await library.list('setlists')).length,1);
});
test('exact unique chart text links automatically, ambiguous charts and short lyric collisions stay unguessed',()=>{
 const target={...song(),sections:[],lyric_deck:{version:1,slides:[{label:'One',lyrics:song().sections[0].lyrics,musician_text:'',blank:false}]}};
 let index=chartIndex([row(song())],[row(target)]);assert.equal(prepareSong(target,index).linked,1);
 const other=song();other.sections[0].musician_text='[D]Synthetic morning fills this room';index=chartIndex([row(song()),row(other,'other')],[row(target)]);assert.equal(prepareSong(target,index).linked,0);
 const short={...song(),sections:[{label:'Short',lyrics:'Amen',musician_text:'[C]Amen'}]};assert.equal(chartIndex([row(short)],[row({...target,lyric_deck:{slides:[{lyrics:'Amen'}]}})]).size,0);
});
test('readable page splits retain every lyric line, aligned chart character and repeated section order',()=>{
 const lyrics=Array.from({length:24},(_,i)=>`Synthetic lyric number ${i}`).join('\n'),chart=Array.from({length:24},(_,i)=>`  C    G\nSynthetic lyric number ${i}`).join('\n');
 const pages=readablePages(lyrics,chart);assert.ok(pages.length>1);assert.equal(pages.map(page=>page.lyrics).join('\n'),lyrics);assert.equal(pages.map(page=>page.musician_text).join('\n'),chart);
 const prepared=prepareSong({...song(),sections:[{label:'Verse',lyrics,musician_text:chart}],lucent_rehearsal_order:'1,1'}).document;
 assert.equal(prepared.lucent_rehearsal_order.split(',').length,prepared.sections.length*2);assert.equal(prepared.import_review.verification.status,'ready');
 const uncertain=readablePages(lyrics,'Unaligned music diagram');assert.equal(uncertain.length,1);assert.equal(uncertain[0].musician_text,'Unaligned music diagram');
});
test('generic Scripture import preserves literal text, source order, held slides and excludes speaker notes',async()=>{
 const exportFile=file('Synthetic Scripture.pptx',officeZip(pptxParts([{texts:['[John 3:16]\nSynthetic verse text'],admin:true},{texts:['PRIVATE HIDDEN'],hidden:true},{texts:['Synthetic final reading']},{image:true}])));
 const parsed=await readLibraryFile(exportFile,'scriptures');assert.equal(parsed.document.slides.length,4);assert.equal(parsed.document.slides[0].content,'[John 3:16]\nSynthetic verse text');
 assert.equal(parsed.document.slides[1].type,'blank');assert.equal(parsed.document.import_review.heldSlides.length,2);
 assert.doesNotMatch(JSON.stringify(parsed.document.slides),/PRIVATE/);assert.match(parsed.document.import_review.heldSlides[0].lyrics,/PRIVATE HIDDEN/);
 const library=memory(),one=await saveLibraryFile(exportFile,'scriptures',library),duplicate=await saveLibraryFile(exportFile,'scriptures',library);assert.equal(one.status,'saved');assert.equal(duplicate.status,'duplicate');
 const animation=await saveLibraryFile(exportFile,'animations',library);assert.equal(animation.status,'saved');assert.equal(animation.row.document.lucent_library_section,'animations');
 const service=await saveLibraryFile(exportFile,'services',library);assert.equal(service.row.document.items[0].slides.length,4);assert.equal(service.row.document.import_review.heldSlides.length,2);
});
test('Word and text import remain editable; malformed and oversized files leave existing content intact',async()=>{
 const library=memory(),word=file('Reading.docx',officeZip(docxParts(wordParagraph('Synthetic reading',{title:true})+wordParagraph('First synthetic line\nSecond synthetic line'))));
 const value=await saveLibraryFile(word,'scriptures',library);assert.match(value.row.document.slides.map(page=>page.content).join('\n'),/First synthetic line\nSecond synthetic line/);
 const snapshot=await library.snapshot();await assert.rejects(saveLibraryFile(file('Bad.pptx',new TextEncoder().encode('bad')),'scriptures',library));await assert.rejects(readLibraryFile({name:'Huge.pptx',size:21*1024*1024},'scriptures'),/20 MiB/);assert.deepEqual(await library.snapshot(),snapshot);
 const json=file('Broken.json',new TextEncoder().encode('{'));await assert.rejects(readLibraryFile(json,'animations'),/malformed/);
});
test('future bulk date uploads go directly to Services and re-import cannot recreate them as songs',async()=>{
 const library=memory(),exportFile=file('12 7 26.pptx',officeZip(pptxParts([{texts:['Synthetic first song']},{texts:['Synthetic scripture']},{texts:['Synthetic first song']}]))),parsed=await inspectSongExportFile(exportFile,{requireFingerprint:true});
 const entries=[{id:1,file:exportFile,status:'ready',kind:parsed.kind,title:parsed.title,sha256:parsed.source.sha256}];
 const saved=await commitBulkSongs(entries,library);assert.equal(saved[0].collection,'setlists');assert.equal((await library.list('songs')).length,0);assert.equal((await library.list('setlists'))[0].document.items[0].slides.length,3);
 await commitBulkSongs(entries,library);assert.equal((await library.list('setlists')).length,1);
});
test('service-wide motion applies to existing and future snapshots without replacing type or typography',()=>{
 const slide={...newLocalSlide('countdown'),content:'Synthetic timer',style:{font_px:64,text_color:'#ffffff',background_color:'#000000',text_align:'left',countdown_overlay:'ring'}};
 const doc={...newLocalSetlist(),items:[{slides:[slide]}]},styled=serviceBackground(doc,motionBackground('teal-orbits'));
 assert.equal(styled.items[0].slides[0].style.font_px,64);assert.equal(styled.items[0].slides[0].style.countdown_overlay,'ring');assert.equal(styled.items[0].slides[0].countdown_seconds,300);assert.equal(doc.items[0].slides[0].style.background_color,'#000000');
 assert.equal(styled.items[0].slides[0].style.background_palette,'teal');
});
test('72 stock motions and 32 animation presets validate without permitting arbitrary CSS or URLs',()=>{
 assert.equal(MOTION_BACKGROUNDS.length,72);for(const item of MOTION_BACKGROUNDS)assert.deepEqual(normalizeAudienceStyle(motionBackground(item.id)),motionBackground(item.id));
 assert.equal(STOCK_ANIMATIONS.length,32);assert.equal(STOCK_ANIMATIONS.filter(item=>item.kind==='countdown').length,24);
 for(const item of STOCK_ANIMATIONS){const doc=stockAnimation(item.id);assert.equal(doc.slides[0].style.background_motion!==undefined,true);if(item.kind==='countdown')assert.equal(doc.slides[0].countdown_seconds,item.seconds);}
 for(const style of [{background_palette:'url(https://bad.invalid)'},{background_motion:'javascript:alert(1)'},{background_pan:'yes'},{countdown_overlay:'html'}])assert.throws(()=>normalizeAudienceStyle(style));
});
