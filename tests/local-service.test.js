import test from 'node:test';
import assert from 'node:assert/strict';
import { newLocalPresentation, presentationDocument, newLocalSetlist, setlistDocument, snapshotSetlistItem, songSlides, localServiceRun, moveLocalEntry } from '../src/lib/local-library/service-documents.js';
import { audienceMessage, emptyAudienceState, receiveAudienceState } from '../src/lib/audience-protocol.js';
const presentation=()=>({...newLocalPresentation(),title:'Synthetic welcome'});
const record=(doc,id='p1',revision=1)=>({id,revision,deleted:false,document:{...doc,id}});
const song=()=>record({title:'Synthetic song',sections:[{label:'Verse',lyrics:'Synthetic verse',musician_text:'[C] Synthetic verse'},{label:'Chorus',lyrics:'Synthetic chorus',musician_text:'[G] Synthetic chorus'}],lucent_rehearsal_order:'1,2,1'},'song1');

test('song insertion preserves arrangement and creates detached uniquely identified pages',()=>{
 const source=song(),slides=songSlides(source);assert.deepEqual(slides.map(s=>s.content),['Synthetic verse','Synthetic chorus','Synthetic verse']);
 assert.equal(new Set(slides.map(s=>s.id)).size,3);slides[0].content='Edited';assert.equal(source.document.sections[0].lyrics,'Synthetic verse');
 assert.throws(()=>songSlides({...source,deleted:true}),/available/);
});
test('setlist snapshots remain stable after source edits/archive and allow repeated sources',()=>{
 const source=record(presentation()),one=snapshotSetlistItem('presentations',source),two=snapshotSetlistItem('presentations',source);
 const doc=setlistDocument({...newLocalSetlist(),title:'Synthetic service',items:[one,two]});source.document.slides[0].content='Changed';source.deleted=true;
 assert.equal(doc.items[0].slides[0].content,'');assert.notEqual(one.id,two.id);
 assert.throws(()=>snapshotSetlistItem('presentations',source),/unavailable/);
});
test('local presentation validation preserves metadata and refuses invalid/future structures without mutation',()=>{
 const draft=presentation();draft.custom={retain:true};draft.slides[0].operator_notes='Private';const before=structuredClone(draft);
 assert.deepEqual(presentationDocument(draft),before);
 for(const mutate of [d=>d.schemaVersion=2,d=>d.slides=[],d=>d.slides.push(d.slides[0]),d=>d.slides[0].content='x'.repeat(2001),d=>d.slides[0].style.font_px=100,d=>d.slides[0].type='image']) {const bad=structuredClone(draft);mutate(bad);assert.throws(()=>presentationDocument(bad));}
 assert.deepEqual(draft,before);
});
test('ordered service compilation uses detached snapshots, private notes and black initial output',()=>{
 const p=presentation();p.slides[0].content='Welcome';p.slides[0].operator_notes='Private slide cue';p.slides[0].style={background_color:'#123456',text_color:'#abcdef',font_px:64,text_align:'left'};
 const item=snapshotSetlistItem('presentations',record(p));item.operator_notes='Private band cue';
 const doc={...newLocalSetlist(),title:'Synthetic service',items:[item,snapshotSetlistItem('songs',song())]};
 const run=localServiceRun('setlists',doc);assert.equal(run.initialBlank,true);assert.deepEqual(run.items.map(i=>i.index),[0,1]);assert.equal(run.slides.length,4);
 const message=audienceMessage('s',1,{...run.slides[0],blank:false});assert.doesNotMatch(JSON.stringify(message),/Private|sourceId|section_label/);
 assert.equal(message.style.background_color,'#123456');const displayed=receiveAudienceState(emptyAudienceState(),message,'s',0);assert.equal(displayed.style.text_align,'left');
 run.slides[0].content='Runtime change';assert.equal(doc.items[0].slides[0].content,'Welcome');
 assert.throws(()=>localServiceRun('setlists',{...newLocalSetlist(),title:'Empty'}),/Add a saved/);
});
test('slide and item movement is ordered, nonmutating and bounds-checked',()=>{
 const list=[{id:'a'},{id:'b'},{id:'c'}];assert.deepEqual(moveLocalEntry(list,1,-1).map(i=>i.id),['b','a','c']);assert.deepEqual(list.map(i=>i.id),['a','b','c']);
 assert.equal(moveLocalEntry(list,0,-1),list);for(const index of [-1,3,1.5])assert.throws(()=>moveLocalEntry(list,index,1));
});
test('audience rejects unsafe styling and intentional black strips all visible styling/content',()=>{
 for(const style of [{background_color:'url(https://example.invalid)'},{font_px:10000},{text_align:'invalid'}])assert.throws(()=>audienceMessage('s',1,{content:'Text',blank:false,style}));
 const invalid={...audienceMessage('s',1,{content:'Text',blank:false}),style:{font_px:10000}};const initial=emptyAudienceState();assert.equal(receiveAudienceState(initial,invalid,'s',0),initial);
 const black=audienceMessage('s',2,{content:'Private',blank:true,style:{background_color:'#ffffff'}});assert.equal(black.content,'');assert.equal(black.style,undefined);
});
test('setlist item limits, unsupported sources and duplicate identities are refused',()=>{
 const item=snapshotSetlistItem('songs',song()),base={...newLocalSetlist(),title:'Service'};
 assert.throws(()=>setlistDocument({...base,items:[item,item]}));assert.throws(()=>setlistDocument({...base,items:Array.from({length:201},()=>item)}));assert.throws(()=>snapshotSetlistItem('setlists',song()));
});

test('legacy setlists retain editable snapshots but refuse live song cues without chords',()=>{
 const item=snapshotSetlistItem('songs',song());delete item.slides[0].musician_text;delete item.slides[0].source_song;
 const document={...newLocalSetlist(),title:'Legacy service',items:[item]},before=structuredClone(document);
 assert.equal(setlistDocument(document).items.length,1);
 assert.throws(()=>localServiceRun('setlists',document),/missing its paired chord slide/);assert.deepEqual(document,before);
 item.slides[0].musician_text='[C] Repaired chord version';assert.equal(localServiceRun('setlists',document).slides[0].musician_text,'[C] Repaired chord version');
});
test('importing song slides into a presentation retains the mandatory chord pairing',()=>{
 const slides=songSlides(song()),doc={...newLocalPresentation(),title:'Song deck',slides};
 delete doc.slides[0].musician_text;assert.throws(()=>localServiceRun('presentations',doc),/missing its paired chord slide/);
});
