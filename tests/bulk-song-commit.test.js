import test from 'node:test';
import assert from 'node:assert/strict';
import {createLocalLibrary} from '../src/lib/local-library/repository.js';
import {songEditorDraft,songDocumentFromDraft} from '../src/lib/local-library/song-editor.js';
import {buildSongRehearsal} from '../src/lib/local-library/song-presentation.js';
import {bulkSongDraft,commitBulkSongs} from '../src/lib/bulk-song-commit.js';
import {importReviewPrompt,validateImportReview,reviewImportedSong} from '../src/lib/import-ai-review.js';
import {inspectSongExportFile} from '../src/lib/song-export-file.js';
import {officeZip,docxParts,wordParagraph,pptxParts,chartLyrics,chartChords} from './fixtures/office-exports.mjs';
import {createRequire} from 'node:module';
const {schemaForPurpose,systemInstructions}=createRequire(import.meta.url)('../server/assistant.cjs');
function memory(){let rows=new Map(),pending=Promise.resolve();return createLocalLibrary({transaction(mode,work){const next=pending.then(async()=>{const copy=structuredClone(rows);const result=await work({get:async key=>copy.get(key),getAll:async()=>[...copy.values()],put:async row=>copy.set(row.key,structuredClone(row))});if(mode==='readwrite')rows=copy;return result;});pending=next.catch(()=>{});return next;}});}
const file=(name,bytes)=>({name,size:bytes.length,arrayBuffer:async()=>bytes.slice().buffer});
const chart=(title)=>file(title+' Chords.docx',officeZip(docxParts(wordParagraph(title,{title:true})+wordParagraph('Verse 1\n'+chartChords[0]))));
const deck=(title,extra=[])=>file(title+' Lyrics.pptx',officeZip(pptxParts([{texts:[chartLyrics[0]],admin:true},...extra])));
async function entry(id,file){const parsed=await inspectSongExportFile(file,{requireFingerprint:true});return{id,file,name:file.name,title:parsed.title,kind:parsed.kind,sha256:parsed.source.sha256,status:'ready'};}

test('select-all commits paired new drafts, copies title matches, skips duplicates and continues after a bad file',async()=>{
 const library=memory(),original=await library.save('songs','existing',{title:'Existing',sections:[],custom:'keep'},{expectedRevision:0});
 const entries=[await entry(1,deck('Synthetic Pair')),await entry(2,chart('Synthetic Pair')),await entry(3,chart('Existing'))];
 entries.push({...entries[2],id:4,file:{...entries[2].file,name:'Renamed.docx'}},{id:5,status:'ready',kind:'chart',file:file('Broken.docx',new TextEncoder().encode('broken')),sha256:'x'});
 const changes=[];const saved=await commitBulkSongs(entries,library,{onProgress:async(e,change)=>changes.push({id:e.id,...change})});
 assert.equal(saved.length,3);const rows=await library.list('songs');assert.equal(rows.length,3);assert.deepEqual(await library.get('songs','existing'),original);
 const pair=rows.find(row=>row.document.title==='Synthetic Pair');assert.equal(pair.document.lyric_deck.slides[0].lyrics,chartLyrics[0]);assert.equal(pair.document.lyric_deck.slides[0].musician_text,chartChords[0]);assert.equal(pair.document.import_sources.length,2);assert.equal(pair.document.import_review.reviewed,false);
 assert.ok(rows.some(row=>row.document.title==='Existing (imported copy 1)'));assert.ok(changes.some(change=>change.id===4&&change.status==='duplicate'));assert.ok(changes.some(change=>change.id===5&&change.status==='error'));
 await commitBulkSongs(entries,library);assert.equal((await library.list('songs')).length,3);
});

test('hidden and image-only pages retain offstage text and order; usable lyrics can go live with advisory review and missing chords stay explicit',async()=>{
 const parsed=await inspectSongExportFile(deck('Synthetic Held',[{texts:['PRIVATE HIDDEN PAGE'],hidden:true},{image:true},{texts:[chartLyrics[1]]}]));
 const doc=bulkSongDraft(parsed);assert.equal(doc.lyric_deck.slides.length,4);assert.equal(doc.lyric_deck.slides[1].blank,true);assert.equal(doc.lyric_deck.slides[2].blank,true);assert.equal(doc.import_review.heldSlides[0].lyrics,'PRIVATE HIDDEN PAGE');
 assert.doesNotMatch(JSON.stringify(doc.lyric_deck),/PRIVATE/);assert.equal(doc.import_review.heldSlides.length,2);assert.doesNotMatch(JSON.stringify(buildSongRehearsal(doc,[0]).slides),/PRIVATE/);assert.throws(()=>buildSongRehearsal(doc,[0],{requireChords:true}),/matching chords/);
 const draft=songEditorDraft({document:doc});draft.importReview.reviewed=true;const changed=songDocumentFromDraft(draft,doc);assert.equal(changed.import_review.reviewed,true);assert.equal(changed.import_review.heldSlides.length,2);assert.throws(()=>buildSongRehearsal(changed,[0],{requireChords:true}),/matching chords/);
});

test('ambiguous titles are independent drafts and uncertain charts preserve source for repair',async()=>{
 const library=memory(),entries=[await entry(1,chart('Ambiguous')),await entry(2,file('Alternative.docx',officeZip(docxParts(wordParagraph('Ambiguous',{title:true})+wordParagraph('Verse 1\nD\nAnother synthetic line'))))),await entry(3,deck('Ambiguous'))];
 await commitBulkSongs(entries,library);assert.equal((await library.list('songs')).length,3);
 const parsed={kind:'chart',title:'Dense',fileName:'Dense.txt',chartText:'Title: Dense\nVerse 1\nC\n'+'Synthetic words '.repeat(200),warnings:[],source:{sha256:'a'.repeat(64),kind:'chart',name:'Dense.txt'}};
 const doc=bulkSongDraft(parsed);assert.equal(doc.import_review.sourceChart,parsed.chartText);assert.equal(doc.sections[0].lyrics,'');assert.ok(doc.import_review.issues.some(issue=>issue.code==='chart'));
});

test('stop preserves committed entries and a retry never overwrites them; a failed save does not stop later files',async()=>{
 const library=memory(),entries=[await entry(1,chart('One')),await entry(2,chart('Two')),await entry(3,chart('Three'))],abort=new AbortController();
 await commitBulkSongs(entries,library,{signal:abort.signal,onProgress:async(e,change)=>{if(change.status==='imported')abort.abort();}});assert.equal((await library.list('songs')).length,1);
 const baseSave=library.save.bind(library);let failed=false;library.save=async(...args)=>{if(!failed&&args[2].title==='Two'){failed=true;throw Error('Synthetic disk failure');}return baseSave(...args);};
 const result=await commitBulkSongs(entries,library);assert.equal(result.length,1);assert.equal((await library.list('songs')).length,2);
 await commitBulkSongs(entries,library);assert.equal((await library.list('songs')).length,3);
});

test('AI is bounded advisory JSON and preserves all song text; stale results reject instead of overwriting edits',async()=>{
 const library=memory(),doc=bulkSongDraft(await inspectSongExportFile(chart('Synthetic AI'))),row=await library.save('songs','ai',doc,{expectedRevision:0});
 assert.ok(importReviewPrompt(doc).length<=3000);assert.deepEqual(schemaForPurpose('import-review').required,['codes']);assert.match(systemInstructions('import-review'),/untrusted.*DATA/);
 assert.throws(()=>validateImportReview({summary:'x',issues:[{code:'rewrite-lyrics',message:'unsafe'}]}),/invalid review/);
 const request=async(operation,args)=>{assert.equal(args.purpose,'import-review');assert.deepEqual(args.catalog,[]);return{summary:'Check table order.',issues:[{code:'reading-order',message:'Review the alignment.'}]};};
 const reviewed=await reviewImportedSong(library,row,request);assert.deepEqual(reviewed.document.sections,doc.sections);assert.equal(reviewed.document.import_review.reviewed,false);assert.equal(reviewed.document.import_review.ai.status,'complete');
 await library.save('songs','ai',{...reviewed.document,title:'Operator edit'},{expectedRevision:reviewed.revision});await assert.rejects(reviewImportedSong(library,reviewed,request),/changed/);assert.equal((await library.get('songs','ai')).document.title,'Operator edit');
});

test('a stopped unique pair resumes into its own new draft, while intervening edits reject the attachment',async()=>{
 const library=memory(),items=[await entry(1,chart('Resume Pair')),await entry(2,deck('Resume Pair'))],createdRows=new Map(),abort=new AbortController();
 await commitBulkSongs(items,library,{createdRows,signal:abort.signal,onProgress:async(e,change)=>{Object.assign(e,change);if(change.status==='imported')abort.abort();}});
 assert.equal((await library.list('songs')).length,1);assert.equal(createdRows.get(1).document,undefined,'Tracking keeps only identities, not parsed songs');
 await commitBulkSongs(items.filter(e=>e.status==='ready'),library,{createdRows,pairingEntries:items});assert.equal((await library.list('songs')).length,1);assert.ok((await library.list('songs'))[0].document.lyric_deck);
 const other=memory(),rows=[await entry(1,chart('Changed Pair')),await entry(2,deck('Changed Pair'))],track=new Map();await commitBulkSongs([rows[0]],other,{createdRows:track,pairingEntries:rows});rows[0].status='imported';const saved=(await other.list('songs'))[0];await other.save('songs',saved.id,{...saved.document,artist:'Operator edit'},{expectedRevision:saved.revision});const outcomes=[];await commitBulkSongs([rows[1]],other,{createdRows:track,pairingEntries:rows,onProgress:async(e,change)=>outcomes.push(change)});assert.ok(outcomes.some(change=>change.status==='error'&&/paired draft changed/.test(change.error)));assert.equal((await other.list('songs'))[0].document.artist,'Operator edit');
});
