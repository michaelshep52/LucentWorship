import test from 'node:test';
import assert from 'node:assert/strict';
import { linkedDisplayFrames } from '../src/lib/linked-displays.js';
import { buildSongRehearsal } from '../src/lib/local-library/song-presentation.js';
import { appendLiveItem } from '../src/lib/local-library/service-documents.js';

test('lyrics and chords share cue/blackout while notes never enter output frames',()=>{
 const slide={type:'text',content:'Original lyric',musician_text:'[G] Original lyric',operator_notes:'PRIVATE'};
 const frames=linkedDisplayFrames(slide,false);assert.equal(frames.audience.content,'Original lyric');assert.equal(frames.aux.content,'[G] Original lyric');assert.deepEqual(frames.aux,frames.musician);assert.doesNotMatch(JSON.stringify(frames),/PRIVATE|operator_notes/);
 for(const frame of Object.values(linkedDisplayFrames(slide,true)))assert.equal(frame.blank,true);
 for(const frame of Object.values(linkedDisplayFrames({...slide,type:'blank'},false)))assert.equal(frame.blank,true);
 assert.equal(linkedDisplayFrames({content:'No chords'},false).aux.content,'No chords');
});
test('multi-page lyric sections require matched chord pages and preserve repeated arrangements',()=>{
 const lyrics=Array(40).fill('original').join(' '),base={title:'Original',sections:[{label:'Verse',lyrics}]};
 const pages=buildSongRehearsal(base,[0]).slides;
 const chords=pages.map((page,i)=>`[C${i}] ${page.content}`);
 const doc={...base,sections:[{...base.sections[0],musician_text:chords.join('\n---\n')}]};
 const run=buildSongRehearsal(doc,[0,0]);assert.deepEqual(run.slides.map(s=>s.musician_text),[...chords,...chords]);
 assert.throws(()=>buildSongRehearsal({...base,sections:[{...base.sections[0],musician_text:'One unmatched chord page'}]},[0],{requireChords:true}),/matching pages/);
});
test('multiple saved songs and decks append as detached snapshots without overwriting the running service',()=>{
 const song={id:'song',revision:1,document:{title:'Original song',sections:[{label:'Verse',lyrics:'Original lyric',musician_text:'[C] Original lyric'}]}};
 const original={title:'Service',slides:[{id:'start',type:'text',content:'Welcome'}]};
 const first=appendLiveItem(original,'songs',song),second=appendLiveItem(first,'songs',song);
 assert.equal(original.slides.length,1);assert.equal(second.slides.length,3);assert.deepEqual(second.items.map(i=>i.index),[0,1,2]);assert.equal(new Set(second.slides.map(s=>s.id)).size,3);assert.equal(second.slides[2].musician_text,'[C] Original lyric');
 song.document.sections[0].lyrics='Later edit';assert.equal(first.slides[1].content,'Original lyric');
 assert.throws(()=>appendLiveItem(second,'songs',{...song,deleted:true}),/no longer available|unavailable/);
 assert.throws(()=>appendLiveItem({...original,slides:Array(2000).fill(original.slides[0])},'songs',song),/full/);
});

test('song insertion keeps incomplete lyrics usable and the chord feed blank without mutating the queue',()=>{
 const source={id:'incomplete',revision:1,document:{title:'Incomplete song',sections:[{lyrics:'Original first line',musician_text:'  '}]}};
 const run={title:'Running service',slides:[{id:'welcome',type:'text',content:'Welcome'}]};
 const before=structuredClone(run);
 const incomplete=appendLiveItem(run,'songs',source);assert.equal(incomplete.warnings.length,1);const missing=linkedDisplayFrames(incomplete.slides[1],false);assert.equal(missing.audience.content,'Original first line');assert.equal(missing.aux.blank,true);
 assert.deepEqual(run,before);
 source.document.sections[0].musician_text='[C] Original first line';
 const added=appendLiveItem(run,'songs',source);assert.equal(added.slides[1].source_song,true);
 const frames=linkedDisplayFrames(added.slides[1],false);assert.equal(frames.audience.content,'Original first line');assert.equal(frames.aux.content,'[C] Original first line');
});
test('a song never silently falls back to plain lyrics on the chord feed',()=>{
 const frames=linkedDisplayFrames({source_song:true,type:'text',content:'Original lyric',musician_text:''},false);
 assert.equal(frames.audience.blank,false);assert.equal(frames.aux.blank,true);assert.equal(frames.aux.content,'');
 assert.equal(linkedDisplayFrames({type:'text',content:'Welcome'},false).aux.content,'Welcome');
});
