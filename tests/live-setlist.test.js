import test from 'node:test';
import assert from 'node:assert/strict';
import { appendLiveItem, liveSetlistDocument, localServiceRun, newLocalSetlist, snapshotSetlistItem } from '../src/lib/local-library/service-documents.js';
import { buildSongRehearsal } from '../src/lib/local-library/song-presentation.js';
const source={id:'original',revision:2,document:{title:'Original song',sections:[{label:'Verse',lyrics:'Original words',musician_text:'[C] Original words'}]}};
test('save live queue preserves original item identities, snapshots, repeats, chords and notes without combining notes twice',()=>{
 const item={...snapshotSetlistItem('songs',source),operator_notes:'PRIVATE item note'};item.slides[0].operator_notes='PRIVATE slide note';
 const initial={...newLocalSetlist(),title:'Original service',items:[item]};
 const live=appendLiveItem(localServiceRun('setlists',initial),'songs',source);
 const document=liveSetlistDocument(live,'Saved full service'),reopened=localServiceRun('setlists',document);
 assert.equal(document.title,'Saved full service');assert.equal(document.items.length,2);assert.equal(document.items[0].id,item.id);assert.equal(document.items[0].sourceRevision,2);
 assert.deepEqual(reopened.slides.map(s=>[s.content,s.musician_text,s.operator_notes,s.style]),live.slides.map(s=>[s.content,s.musician_text,s.operator_notes,s.style]));assert.equal(reopened.slides[0].operator_notes,'PRIVATE item note\nPRIVATE slide note');
 assert.equal(initial.items.length,1);document.items[0].slides[0].content='Changed saved copy';assert.equal(live.slides[0].content,'Original words');
});
test('draft song rehearsal captures all original content before additional songs and reopens without needing its source',()=>{
 const run=buildSongRehearsal(source.document,[0,0]);
 const saved=liveSetlistDocument(appendLiveItem(run,'songs',source),'Draft and queued song');
 assert.equal(saved.items[0].detached,true);assert.equal(saved.items.length,2);
 const reopened=localServiceRun('setlists',saved);assert.deepEqual(reopened.slides.map(s=>s.content),['Original words','Original words','Original words']);assert.ok(reopened.slides.every(s=>s.musician_text==='[C] Original words'));
 assert.throws(()=>liveSetlistDocument(run,'  '),/title/);
});
test('saved presentation starts with actual source metadata and retains styling in the live setlist copy',()=>{
 const song=snapshotSetlistItem('songs',source),slide={...song.slides[0],style:{background_color:'#123456',text_color:'#abcdef',font_px:64,text_align:'left'}};
 const record={id:'deck',revision:3,document:{kind:'local-presentation',schemaVersion:1,title:'Deck',slides:[slide]}};
 const run=localServiceRun('presentations',record.document,record),saved=liveSetlistDocument(run,'Saved deck service');assert.equal(saved.items[0].sourceId,'deck');assert.equal(saved.items[0].sourceRevision,3);assert.deepEqual(saved.items[0].slides[0].style,slide.style);
});
